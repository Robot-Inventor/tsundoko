import {
    type BookmarkScope,
    bookmarkPageSize,
    httpStatus,
    listSortBy,
    maxBookmarkPageSize,
    maxSearchQueryLength,
    parseSortBy
} from "./lib/bookmark";
import { apiError, bookmarkIdParam, orThrow } from "./lib/http";
import { getBookmarkWithContent, getRelatedBookmarks } from "./db/bookmarkContent";
import { Hono } from "hono";
import { bookmarkListRateLimit } from "./lib/serverNetwork";
import { decodeBookmarkCursor } from "./lib/bookmarkCache";
import { listBookmarks } from "./db/bookmarks";
import { toReadingTimeFilter } from "./lib/search";
import { validator } from "hono/validator";

const bookmarkReadApi = new Hono<{ Variables: { userId: string } }>()
    .get("/api/bookmarks/:id/content", bookmarkListRateLimit, bookmarkIdParam, async (context) => {
        const { id } = context.req.valid("param");

        try {
            const bookmark = await getBookmarkWithContent(id, context.get("userId"));

            return bookmark
                ? context.json(bookmark, httpStatus.ok)
                : context.json(apiError("bookmark.notFound"), httpStatus.notFound);
        } catch {
            return context.json(apiError("bookmark.loadFailed"), httpStatus.internalServerError);
        }
    })
    .get("/api/bookmarks/:id/related", bookmarkListRateLimit, bookmarkIdParam, async (context) => {
        const { id } = context.req.valid("param");

        try {
            const related = await getRelatedBookmarks(id, context.get("userId"));

            return related
                ? context.json(related, httpStatus.ok)
                : context.json(apiError("bookmark.notFound"), httpStatus.notFound);
        } catch {
            return context.json(apiError("bookmark.loadFailed"), httpStatus.internalServerError);
        }
    });

const minimumPageSize = 1;

const listQuery = validator("query", (value, context) => {
    const first = (name: string): string => {
        const raw = value[name];

        return (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";
    };

    const searchTerm = first("q");

    if (searchTerm.length > maxSearchQueryLength) {
        return context.json(apiError("bookmark.tooLong"), httpStatus.badRequest);
    }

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
});

const bookmarkListApi = new Hono<{ Variables: { userId: string } }>().get(
    "/api/bookmarks",
    bookmarkListRateLimit,
    listQuery,
    async (context) => {
        const query = context.req.valid("query");
        const cursor = query.cursor ? decodeBookmarkCursor(listSortBy(query.q, query.sortBy), query.cursor) : null;

        if (query.cursor && !cursor) return context.json(apiError("bookmark.invalidCursor"), httpStatus.badRequest);

        const page = await orThrow("bookmark.loadFailed", () =>
            listBookmarks(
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
            )
        );

        return context.json(page, httpStatus.ok);
    }
);

const bookmarkRoutes = new Hono<{ Variables: { userId: string } }>()
    .route("/", bookmarkReadApi)
    .route("/", bookmarkListApi);

export { bookmarkRoutes };
