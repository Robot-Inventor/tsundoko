import { saveBookmarkFromUrl, saveBookmarkOutcomeStatus } from "./lib/saveBookmarkFlow";
import type { ErrorCode } from "./lib/errorCodes";
import { Hono } from "hono";
import { apiError } from "./lib/apiError";
import { bookmarkWriteRateLimit } from "./lib/rateLimits";
import { httpStatus } from "./lib/bookmark";
import { parseBookmarkCreation } from "./parseBookmarkCreation";
import { parseContentType } from "./lib/mediaType";
import { requestBodyLimit } from "./lib/requestBodyLimit";

const bookmarkCreateApi = new Hono<{ Variables: { userId: string } }>().post(
    "/api/bookmarks",
    bookmarkWriteRateLimit,
    requestBodyLimit("bookmark.tooLong"),
    async (context) => {
        context.header("Cache-Control", "no-store");

        if (parseContentType(context.req.header("content-type"))?.essence !== "application/json") {
            return context.json(apiError("bookmark.invalidJson"), httpStatus.unsupportedMediaType);
        }

        const input = parseBookmarkCreation(await context.req.text());

        if ("error" in input) {
            return context.json(apiError(input.error), httpStatus.badRequest);
        }

        const outcome = await saveBookmarkFromUrl({
            tags: input.tags,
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
    }
);

export { bookmarkCreateApi };
