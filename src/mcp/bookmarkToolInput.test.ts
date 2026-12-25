import { expect, it } from "vitest";
import { type } from "arktype";
import { updateBookmarkInput } from "./bookmarkToolInput";

const bookmarkId = "0194f1c4-0000-7000-8000-000000000000";
const titleAtTheLimit = 512;
const overlongTitleLength = 513;

it.each([
    ["rejects a title longer than 512 characters", "a".repeat(overlongTitleLength), true],
    ["accepts a title of 512 characters", "a".repeat(titleAtTheLimit), false]
] as const)("%s", (_description, title, invalid) => {
    expect(updateBookmarkInput({ id: bookmarkId, title }) instanceof type.errors).toBe(invalid);
});
