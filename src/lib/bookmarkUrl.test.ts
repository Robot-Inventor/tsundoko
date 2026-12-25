import { expect, it } from "vitest";
import { maxBookmarkUrlLength, maxImageUrlLength, parseBookmarkUrl, parseImageUrl } from "./bookmark";

const oneCharacter = 1;

const urlOfLength = (length: number): string =>
    `https://example.com/${"a".repeat(length - "https://example.com/".length)}`;

it("parseBookmarkUrl rejects a URL longer than the bookmark limit", () => {
    expect(parseBookmarkUrl(urlOfLength(maxBookmarkUrlLength + oneCharacter))).toBeNull();
});

it("parseImageUrl accepts a long OGP image URL that fits the image limit", () => {
    expect(parseImageUrl(urlOfLength(maxImageUrlLength - oneCharacter))).not.toBeNull();
});

it("parseImageUrl rejects an image URL longer than the image limit", () => {
    expect(parseImageUrl(urlOfLength(maxImageUrlLength + oneCharacter))).toBeNull();
});
