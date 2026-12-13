import { describe, expect, it } from "vitest";
import { type } from "arktype";
import { updateBookmarkInput } from "./bookmarkToolInput";

const titleAtTheLimit = 512;
const overlongTitleLength = 513;
const bookmarkId = "0194f1c4-0000-7000-8000-000000000000";

describe("update bookmark tool input", () => {
    it("rejects a title longer than 512 characters", () => {
        expect(
            updateBookmarkInput({ id: bookmarkId, title: "a".repeat(overlongTitleLength) }) instanceof type.errors
        ).toBe(true);
    });

    it("accepts a title of 512 characters", () => {
        expect(updateBookmarkInput({ id: bookmarkId, title: "a".repeat(titleAtTheLimit) }) instanceof type.errors).toBe(
            false
        );
    });
});
