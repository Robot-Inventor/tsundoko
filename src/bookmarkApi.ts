// oxlint-disable import/max-dependencies -- The route module legitimately wires validation, storage, and rate limiting.
import {
    type BookmarkScope,
    type ReadingTimeFilter,
    bookmarkPageSize,
    httpStatus,
    maxBookmarkPageSize
} from "./lib/bookmark";
import { type SortBy, listSortBy, parseSortBy } from "./lib/bookmarkSort";
import { bookmarkListRateLimit, bookmarkWriteRateLimit } from "./lib/rateLimits";
import { deleteBookmark, listBookmarks, setBookmarkArchived } from "./db/bookmarks";
import { saveBookmarkFromUrl, saveBookmarkOutcomeStatus } from "./lib/saveBookmarkFlow";
import type { ErrorCode } from "./lib/errorCodes";
import { Hono } from "hono";
import { apiError } from "./lib/apiError";
import { bookmarkUrl } from "./lib/bookmarkUrl";
import { decodeBookmarkCursor } from "./lib/bookmarkCursor";
import { getBookmarkWithContent } from "./db/bookmarkContent";
import { getRelatedBookmarks } from "./db/bookmarkRelated";
import { normalizeTagNames } from "./lib/tags";
import { parseContentType } from "./lib/mediaType";
import { requestBodyLimit } from "./lib/requestBodyLimit";
import { toReadingTimeFilter } from "./lib/searchQuery";
import { type } from "arktype";
import { updateBookmark } from "./db/bookmarkUpdate";
import { validator } from "hono/validator";

// An edited title only needs to be non-empty; pages may legitimately have no title of their own.
const minimumTitleLength = 1;

// A page size below one would loop forever on an empty page.
const minimumPageSize = 1;

const previewRequest = type("string.json.parse").to({
    tags: type("string[]").optional(),
    url: bookmarkUrl
});

const archiveRequest = type({
    archivedAt: "string.date.parse | null"
});

const editRequest = type({
    tags: "string[]",
    title: type("string.trim").to(type("string").atLeastLength(minimumTitleLength))
});

const bookmarkId = type("string.uuid");

// oxlint-disable id-length -- "q" is the search parameter name defined by the API.
const listQuery = validator(
    "query",
    (
        value
    ): {
        cursor: string;
        limit: number;
        q: string;
        readingTime: ReadingTimeFilter | null;
        scope: BookmarkScope;
        sortBy: SortBy;
        tag: string;
    } => {
        // A repeated parameter arrives as an array; treat the first value as the query.
        const first = (name: string): string => {
            const raw = value[name];

            return (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";
        };

        const q = first("q");
        const tag = first("tag");

        // An unknown scope falls back to the default instead of failing, so stale clients keep working.
        const scope: BookmarkScope = first("scope") === "archived" ? "archived" : "active";

        // An unknown reading time range falls back to no filtering, like an unknown scope does.
        const readingTime = toReadingTimeFilter(first("readingTime"));

        // An invalid page size falls back to the default instead of failing, like an unknown scope does.
        const requestedLimit = Number(first("limit"));
        const limit =
            Number.isInteger(requestedLimit) && requestedLimit >= minimumPageSize
                ? Math.min(requestedLimit, maxBookmarkPageSize)
                : bookmarkPageSize;

        return {
            cursor: first("cursor"),
            limit,
            q,
            readingTime,
            scope,
            sortBy: parseSortBy(first("sortBy")),
            tag
        };
    }
);
// oxlint-enable id-length

const bookmarkIdParam = validator("param", (value): { id: string } => {
    const id = value["id"]?.trim() ?? "";

    // An empty id fails the bookmark lookup later and turns into a 404 response.
    return {
        id: bookmarkId(id) instanceof type.errors ? "" : id
    };
});

const archivePayload = validator("json", (value, context) => {
    const parsed = archiveRequest(value);

    if (parsed instanceof type.errors) {
        return context.json(apiError("bookmark.invalidArchivedAt"), httpStatus.badRequest);
    }

    return parsed;
});

const editPayload = validator("json", (value, context) => {
    const parsed = editRequest(value);

    if (parsed instanceof type.errors) {
        return context.json(apiError("bookmark.invalidTitle"), httpStatus.badRequest);
    }

    return parsed;
});

const bookmarkApi = new Hono<{ Variables: { userId: string } }>()
    .get("/api/bookmarks/:id/content", bookmarkListRateLimit, bookmarkIdParam, async (context) => {
        context.header("Cache-Control", "no-store");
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
        context.header("Cache-Control", "no-store");
        const { id } = context.req.valid("param");

        try {
            const related = await getRelatedBookmarks(id, context.get("userId"));

            return related
                ? context.json(related, httpStatus.ok)
                : context.json(apiError("bookmark.notFound"), httpStatus.notFound);
        } catch {
            return context.json(apiError("bookmark.loadFailed"), httpStatus.internalServerError);
        }
    })
    .get("/api/bookmarks", bookmarkListRateLimit, listQuery, async (context) => {
        context.header("Cache-Control", "no-store");
        const query = context.req.valid("query");
        // A search keeps its relevance order, so its cursor follows the default date sort.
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
    })
    .post("/api/bookmarks", bookmarkWriteRateLimit, requestBodyLimit("bookmark.tooLong"), async (context) => {
        context.header("Cache-Control", "no-store");

        if (parseContentType(context.req.header("content-type"))?.essence !== "application/json") {
            return context.json(apiError("bookmark.invalidJson"), httpStatus.unsupportedMediaType);
        }

        const input = previewRequest(await context.req.text());

        if (input instanceof type.errors) {
            return context.json(apiError("bookmark.invalidUrl"), httpStatus.badRequest);
        }

        const tagNames = normalizeTagNames(input.tags ?? []);

        if (!tagNames) {
            return context.json(apiError("tag.invalid"), httpStatus.badRequest);
        }

        const outcome = await saveBookmarkFromUrl({
            tags: tagNames,
            url: input.url.href,
            userId: context.get("userId")
        });

        if (outcome.status === "created") {
            return context.json(outcome.bookmark, httpStatus.created);
        }

        const errorByOutcome = {
            duplicate: "bookmark.duplicate",
            invalidUrl: "bookmark.invalidUrl",
            saveFailed: "bookmark.saveFailed"
        } as const satisfies Record<typeof outcome.status, ErrorCode>;

        return context.json(apiError(errorByOutcome[outcome.status]), saveBookmarkOutcomeStatus[outcome.status]);
    })
    .patch(
        "/api/bookmarks/:id",
        bookmarkWriteRateLimit,
        requestBodyLimit("bookmark.tooLong"),
        bookmarkIdParam,
        archivePayload,
        async (context) => {
            context.header("Cache-Control", "no-store");
            const { id } = context.req.valid("param");
            const { archivedAt } = context.req.valid("json");

            try {
                const updated = await setBookmarkArchived(id, archivedAt, context.get("userId"));

                return updated
                    ? context.json(updated, httpStatus.ok)
                    : context.json(apiError("bookmark.notFound"), httpStatus.notFound);
            } catch {
                return context.json(apiError("bookmark.saveFailed"), httpStatus.internalServerError);
            }
        }
    )
    .put(
        "/api/bookmarks/:id",
        bookmarkWriteRateLimit,
        requestBodyLimit("bookmark.tooLong"),
        bookmarkIdParam,
        editPayload,
        async (context) => {
            context.header("Cache-Control", "no-store");
            const { id } = context.req.valid("param");
            const { tags, title } = context.req.valid("json");
            const tagNames = normalizeTagNames(tags);

            if (!tagNames) {
                return context.json(apiError("tag.invalid"), httpStatus.badRequest);
            }

            try {
                const updated = await updateBookmark({ id, tags: tagNames, title, userId: context.get("userId") });

                return updated
                    ? context.json(updated, httpStatus.ok)
                    : context.json(apiError("bookmark.notFound"), httpStatus.notFound);
            } catch {
                return context.json(apiError("bookmark.saveFailed"), httpStatus.internalServerError);
            }
        }
    )
    .delete("/api/bookmarks/:id", bookmarkWriteRateLimit, bookmarkIdParam, async (context) => {
        context.header("Cache-Control", "no-store");
        const { id } = context.req.valid("param");

        try {
            const deleted = await deleteBookmark(id, context.get("userId"));

            return deleted
                ? context.body(null, httpStatus.noContent)
                : context.json(apiError("bookmark.notFound"), httpStatus.notFound);
        } catch {
            return context.json(apiError("bookmark.saveFailed"), httpStatus.internalServerError);
        }
    });

type BookmarkApi = typeof bookmarkApi;

export { type BookmarkApi, bookmarkApi };
