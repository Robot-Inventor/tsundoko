import { describe, expect, it } from "vitest";
import { maxBookmarkUrlLength, maxImageUrlLength, parseBookmarkUrl, parseImageUrl } from "./bookmarkUrl";

const urlPrefixLength = 20;
const oneCharacter = 1;
const overBookmarkUrlLimit = maxBookmarkUrlLength + oneCharacter;
const fittingImageUrlLength = maxImageUrlLength - oneCharacter;
const overImageUrlLimit = maxImageUrlLength + oneCharacter;

const urlOfLength = (length: number): string => `https://example.com/${"a".repeat(length - urlPrefixLength)}`;

describe("parseBookmarkUrl", () => {
    it("rejects a URL longer than the bookmark limit", () => {
        expect(parseBookmarkUrl(urlOfLength(overBookmarkUrlLimit))).toBeNull();
    });
});

describe("parseImageUrl", () => {
    it("accepts a long OGP image URL that fits the image limit", () => {
        expect(parseImageUrl(urlOfLength(fittingImageUrlLength))).not.toBeNull();
    });

    it("rejects an image URL longer than the image limit", () => {
        expect(parseImageUrl(urlOfLength(overImageUrlLimit))).toBeNull();
    });
});
