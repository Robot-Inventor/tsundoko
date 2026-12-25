import { httpStatus, maxBookmarkTitleLength } from "./lib/bookmark";
import { apiError } from "./lib/http";
import { type } from "arktype";
import { validator } from "hono/validator";

const archiveRequest = type({
    archivedAt: "string.date.parse | null"
});

const minimumTitleLength = 1;

const editRequest = type({
    tags: "string[]",
    title: type("string.trim").to(type("string").atLeastLength(minimumTitleLength).atMostLength(maxBookmarkTitleLength))
});

const archivePayload = validator("json", (value, context) => {
    const parsed = archiveRequest(value);

    return parsed instanceof type.errors
        ? context.json(apiError("bookmark.invalidArchivedAt"), httpStatus.badRequest)
        : parsed;
});

const editPayload = validator("json", (value, context) => {
    const parsed = editRequest(value);

    return parsed instanceof type.errors
        ? context.json(apiError("bookmark.invalidTitle"), httpStatus.badRequest)
        : parsed;
});

export { archivePayload, editPayload };
