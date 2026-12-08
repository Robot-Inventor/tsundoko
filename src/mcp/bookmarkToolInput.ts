import { type } from "arktype";

const minimumTitleLength = 1;
const bookmarkIdInput = type({ id: "string.uuid" });

const addBookmarkInput = type({ "tags?": "string[]", url: "string" });

const updateBookmarkInput = type({
    id: "string.uuid",
    "tags?": "string[]",
    "title?": type("string.trim").to(type("string").atLeastLength(minimumTitleLength))
});

const archiveBookmarkInput = type({ archived: "boolean", id: "string.uuid" });

export { addBookmarkInput, archiveBookmarkInput, bookmarkIdInput, updateBookmarkInput };
