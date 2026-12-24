import { beforeEach, describe, expect, it } from "vitest";
import { clearReaderScrollOffsets, getReaderScrollOffset, saveReaderScrollOffset } from "./readerGestures";

const firstArticle = "bookmark-a";
const secondArticle = "bookmark-b";
const noOffset = 0;
const scrolledDown = 480;
const rescrolled = 120;

describe("readerScroll", () => {
    beforeEach(() => {
        clearReaderScrollOffsets();
    });

    it("reports the top for an article that was never scrolled", () => {
        expect(getReaderScrollOffset(firstArticle)).toBe(noOffset);
    });

    it("reports the top when there is no article to look up", () => {
        expect(getReaderScrollOffset(null)).toBe(noOffset);
    });

    it("keeps positions separately for each article", () => {
        saveReaderScrollOffset(firstArticle, scrolledDown);

        expect(getReaderScrollOffset(firstArticle)).toBe(scrolledDown);
        expect(getReaderScrollOffset(secondArticle)).toBe(noOffset);
    });

    it("keeps the newest position when an article is saved again", () => {
        saveReaderScrollOffset(firstArticle, scrolledDown);
        saveReaderScrollOffset(firstArticle, rescrolled);

        expect(getReaderScrollOffset(firstArticle)).toBe(rescrolled);
    });

    it("forgets every position when the reader session ends", () => {
        saveReaderScrollOffset(firstArticle, scrolledDown);
        saveReaderScrollOffset(secondArticle, rescrolled);

        clearReaderScrollOffsets();

        expect(getReaderScrollOffset(firstArticle)).toBe(noOffset);
        expect(getReaderScrollOffset(secondArticle)).toBe(noOffset);
    });
});
