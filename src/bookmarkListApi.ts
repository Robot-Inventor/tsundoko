import {
    type BookmarkScope,
    type ReadingTimeFilter,
    bookmarkPageSize,
    httpStatus,
    maxBookmarkPageSize
} from "./lib/bookmark";
import { type SortBy, listSortBy, parseSortBy } from "./lib/bookmarkSort";
import { Hono } from "hono";
import { apiError } from "./lib/apiError";
import { bookmarkListRateLimit } from "./lib/rateLimits";
import { decodeBookmarkCursor } from "./lib/bookmarkCursor";
import { listBookmarks } from "./db/bookmarks";
import { toReadingTimeFilter } from "./lib/searchQuery";
import { validator } from "hono/validator";

const minimumPageSize = 1;

const listQuery = validator(
    "query",
    (
        value
    ): {
        cursor: string;
        limit: number;
        // oxlint-disable-next-line id-length -- "q" is the public search parameter.
        q: string;
        readingTime: ReadingTimeFilter | null;
        scope: BookmarkScope;
        sortBy: SortBy;
        tag: string;
    } => {
        const first = (name: string): string => {
            const raw = value[name];

            return (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";
        };

        const searchTerm = first("q");
        const tag = first("tag");

        const scope: BookmarkScope = first("scope") === "archived" ? "archived" : "active";

        const readingTime = toReadingTimeFilter(first("readingTime"));

        const requestedLimit = Number(first("limit"));
        const limit =
            Number.isInteger(requestedLimit) && requestedLimit >= minimumPageSize
                ? Math.min(requestedLimit, maxBookmarkPageSize)
                : bookmarkPageSize;

        return {
            cursor: first("cursor"),
            limit,
            // oxlint-disable-next-line id-length -- "q" is the public search parameter.
            q: searchTerm,
            readingTime,
            scope,
            sortBy: parseSortBy(first("sortBy")),
            tag
        };
    }
);

const bookmarkListApi = new Hono<{ Variables: { userId: string } }>().get(
    "/api/bookmarks",
    bookmarkListRateLimit,
    listQuery,
    async (context) => {
        context.header("Cache-Control", "no-store");
        const query = context.req.valid("query");
        const cursor = query.cursor ? decodeBookmarkCursor(listSortBy(query.q, query.sortBy), query.cursor) : null;

        if (query.cursor && !cursor) {
            return context.json(apiError("bookmark.invalidCursor"), httpStatus.badRequest);
        }

        try {
            return context.json(
                await listBookmarks(
                    {
                        cursor,
                        limit: query.limit,
                        query: query.q,
                        readingTime: query.readingTime,
                        scope: query.scope,
                        sortBy: query.sortBy,
                        tag: query.tag
                    },
                    context.get("userId")
                ),
                httpStatus.ok
            );
        } catch {
            return context.json(apiError("bookmark.loadFailed"), httpStatus.internalServerError);
        }
    }
);

export { bookmarkListApi };
