import type { Bookmark, BookmarkPage } from "./bookmark";
import { describe, expect, it } from "vitest";
import { insertBookmarkIntoPages, removeBookmarkFromPages } from "./bookmarkListCache";

const makeBookmark = (id: string, title: string, addedAt: string): Bookmark => ({
    addedAt: new Date(addedAt),
    description: null,
    faviconUrl: null,
    id,
    publishedAt: null,
    readingTime: null,
    siteName: "Example",
    tags: [],
    thumbnailFit: "center",
    thumbnailUrl: null,
    title,
    url: `https://example.com/${id}`
});

const pageOf = (bookmarks: Bookmark[]): BookmarkPage => ({
    bookmarks,
    nextCursor: null,
    related: []
});

const ids = (pages: BookmarkPage[]): string[] => pages.flatMap((page) => page.bookmarks.map((bookmark) => bookmark.id));

describe("bookmark list cache", () => {
    it("removes a bookmark from every loaded page", () => {
        const pages = [
            pageOf([
                makeBookmark("a", "a", "2024-01-02T00:00:00.000Z"),
                makeBookmark("b", "b", "2024-01-01T00:00:00.000Z")
            ]),
            pageOf([makeBookmark("c", "c", "2023-12-31T00:00:00.000Z")])
        ] as const;

        expect(ids(removeBookmarkFromPages(pages, "b"))).toEqual(["a", "c"]);
    });

    it("inserts a bookmark into the page that holds its sorted position", () => {
        const pages = [
            pageOf([
                makeBookmark("newest", "newest", "2024-01-03T00:00:00.000Z"),
                makeBookmark("older", "older", "2024-01-02T00:00:00.000Z")
            ]),
            pageOf([makeBookmark("oldest", "oldest", "2024-01-01T00:00:00.000Z")])
        ] as const;

        const inserted = makeBookmark("middle", "middle", "2024-01-02T12:00:00.000Z");

        expect(ids(insertBookmarkIntoPages(pages, inserted, "newest"))).toEqual([
            "newest",
            "middle",
            "older",
            "oldest"
        ]);
    });

    it("places a title on the page whose last title sorts after it", () => {
        const pages = [
            pageOf([
                makeBookmark("alpha", "alpha", "2024-01-03T00:00:00.000Z"),
                makeBookmark("charlie", "charlie", "2024-01-02T00:00:00.000Z")
            ]),
            pageOf([makeBookmark("delta", "delta", "2024-01-01T00:00:00.000Z")])
        ] as const;

        const inserted = makeBookmark("bravo", "bravo", "2024-01-02T12:00:00.000Z");

        expect(ids(insertBookmarkIntoPages(pages, inserted, "titleAsc"))).toEqual([
            "alpha",
            "bravo",
            "charlie",
            "delta"
        ]);
    });
});
