import { type ErrorCode, apiError, bookmarkIdParam, orThrow, requestBodyLimit } from "./lib/http";
import { archivePayload, editPayload } from "./bookmarkMutationPayload";
import { bookmarkUrl, httpStatus } from "./lib/bookmark";
import { bookmarkWriteRateLimit, parseContentType } from "./lib/serverNetwork";
import { deleteBookmark, setBookmarkArchived } from "./db/bookmarks";
import { saveBookmarkFromUrl, saveBookmarkOutcomeStatus } from "./lib/saveBookmarkFlow";
import { Hono } from "hono";
import { normalizeTagNames } from "./lib/tags";
import { type } from "arktype";
import { updateBookmark } from "./db/bookmarkUpdate";

const previewRequest = type("string.json.parse").to({
    tags: type("string[]").optional(),
    url: bookmarkUrl
});

const parseBookmarkCreation = (
    body: string
): { tags: string[]; url: URL } | { error: "bookmark.invalidUrl" | "tag.invalid" } => {
    const input = previewRequest(body);

    if (input instanceof type.errors) {
        return {
            error: "bookmark.invalidUrl"
        };
    }

    const tags = normalizeTagNames(input.tags ?? []);

    return tags
        ? {
              tags,
              url: input.url
          }
        : {
              error: "tag.invalid"
          };
};

const bookmarkCreateApi = new Hono<{ Variables: { userId: string } }>().post(
    "/api/bookmarks",
    bookmarkWriteRateLimit,
    requestBodyLimit("bookmark.tooLong"),
    async (context) => {
        if (parseContentType(context.req.header("content-type"))?.essence !== "application/json") {
            return context.json(apiError("bookmark.invalidJson"), httpStatus.unsupportedMediaType);
        }

        const input = parseBookmarkCreation(await context.req.text());

        if ("error" in input) return context.json(apiError(input.error), httpStatus.badRequest);

        const outcome = await saveBookmarkFromUrl({
            tags: input.tags,
            url: input.url.href,
            userId: context.get("userId")
        });

        if (outcome.status === "created") return context.json(outcome.bookmark, httpStatus.created);

        const errorByOutcome = {
            duplicate: "bookmark.duplicate",
            invalidUrl: "bookmark.invalidUrl",
            saveFailed: "bookmark.saveFailed"
        } as const satisfies Record<typeof outcome.status, ErrorCode>;

        return context.json(apiError(errorByOutcome[outcome.status]), saveBookmarkOutcomeStatus[outcome.status]);
    }
);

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

const bookmarkWriteApi = new Hono<{ Variables: { userId: string } }>()
    .route("/", bookmarkCreateApi)
    .route("/", bookmarkMutationApi);

export { bookmarkMutationApi, bookmarkWriteApi };
