import { beforeEach, expect, it } from "vitest";
import { clearReaderScrollOffsets, getReaderScrollOffset, saveReaderScrollOffset } from "./readerGestures";

const firstArticle = "bookmark-a";
const secondArticle = "bookmark-b";
const noOffset = 0;
const scrolledDown = 480;
const rescrolled = 120;

beforeEach(clearReaderScrollOffsets);

it.each([
    ["reports the top for an article that was never scrolled", firstArticle],
    ["reports the top when there is no article to look up", null]
] as const)("%s", (_name, article) => {
    expect(getReaderScrollOffset(article)).toBe(noOffset);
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
