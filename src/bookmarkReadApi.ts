import { Hono } from "hono";
import { apiError } from "./lib/apiError";
import { bookmarkIdParam } from "./bookmarkIdParam";
import { bookmarkListRateLimit } from "./lib/rateLimits";
import { getBookmarkWithContent } from "./db/bookmarkContent";
import { getRelatedBookmarks } from "./db/bookmarkRelated";
import { httpStatus } from "./lib/bookmark";

const bookmarkReadApi = new Hono<{ Variables: { userId: string } }>()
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
    });

export { bookmarkReadApi };
