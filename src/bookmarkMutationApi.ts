import { archivePayload, editPayload } from "./bookmarkMutationPayload";
import { deleteBookmark, setBookmarkArchived } from "./db/bookmarks";
import { Hono } from "hono";
import { apiError } from "./lib/apiError";
import { bookmarkIdParam } from "./bookmarkIdParam";
import { bookmarkWriteRateLimit } from "./lib/rateLimits";
import { httpStatus } from "./lib/bookmark";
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

export { bookmarkMutationApi };
