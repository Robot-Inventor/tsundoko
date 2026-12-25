import { apiError, orThrow } from "./lib/apiError";
import { archivePayload, editPayload } from "./bookmarkMutationPayload";
import { deleteBookmark, setBookmarkArchived } from "./db/bookmarks";
import { Hono } from "hono";
import { bookmarkIdParam } from "./bookmarkIdParam";
import { bookmarkWriteRateLimit } from "./lib/rateLimits";
import { httpStatus } from "./lib/httpStatus";
import { normalizeTagNames } from "./lib/tags";
import { requestBodyLimit } from "./lib/requestBodyLimit";
import { updateBookmark } from "./db/bookmarkUpdate";

const bookmarkMutationApi = new Hono<{ Variables: { userId: string } }>()
    .patch(
        "/api/bookmarks/:id",
        bookmarkWriteRateLimit,
        requestBodyLimit("bookmark.tooLong"),
        bookmarkIdParam,
        archivePayload,
        async (context) => {
            const { id } = context.req.valid("param");
            const { archivedAt } = context.req.valid("json");
            const updated = await orThrow("bookmark.saveFailed", () =>
                setBookmarkArchived(id, archivedAt, context.get("userId"))
            );

            return updated
                ? context.json(updated, httpStatus.ok)
                : context.json(apiError("bookmark.notFound"), httpStatus.notFound);
        }
    )
    .put(
        "/api/bookmarks/:id",
        bookmarkWriteRateLimit,
        requestBodyLimit("bookmark.tooLong"),
        bookmarkIdParam,
        editPayload,
        async (context) => {
            const { id } = context.req.valid("param");
            const { tags, title } = context.req.valid("json");
            const tagNames = normalizeTagNames(tags);

            if (!tagNames) return context.json(apiError("tag.invalid"), httpStatus.badRequest);

            const updated = await orThrow("bookmark.saveFailed", () =>
                updateBookmark({ id, tags: tagNames, title, userId: context.get("userId") })
            );

            return updated
                ? context.json(updated, httpStatus.ok)
                : context.json(apiError("bookmark.notFound"), httpStatus.notFound);
        }
    )
    .delete("/api/bookmarks/:id", bookmarkWriteRateLimit, bookmarkIdParam, async (context) => {
        const { id } = context.req.valid("param");
        const deleted = await orThrow("bookmark.saveFailed", () => deleteBookmark(id, context.get("userId")));

        return deleted
            ? context.body(null, httpStatus.noContent)
            : context.json(apiError("bookmark.notFound"), httpStatus.notFound);
    });

export { bookmarkMutationApi };
