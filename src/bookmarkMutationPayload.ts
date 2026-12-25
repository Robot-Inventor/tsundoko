import { apiError } from "./lib/apiError";
import { httpStatus } from "./lib/httpStatus";
import { maxBookmarkTitleLength } from "./lib/bookmark";
import { type } from "arktype";
import { validator } from "hono/validator";

const minimumTitleLength = 1;

const archiveRequest = type({
    archivedAt: "string.date.parse | null"
});

const editRequest = type({
    tags: "string[]",
    title: type("string.trim").to(type("string").atLeastLength(minimumTitleLength).atMostLength(maxBookmarkTitleLength))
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

    if (parsed instanceof type.errors) return context.json(apiError("bookmark.invalidTitle"), httpStatus.badRequest);

    return parsed;
});

export { archivePayload, editPayload };
