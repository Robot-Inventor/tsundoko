import { bookmark, page } from "./bookmarkFixture";
import { describe, expect, it } from "vitest";
import { insertBookmarkIntoPages, removeBookmarkFromPages } from "./bookmarkListCache";

describe("bookmark list cache", () => {
    const alpha = bookmark("alpha", "2024-01-03");
    const bravo = bookmark("bravo", "2024-01-02T12:00:00Z");
    const charlie = bookmark("charlie", "2024-01-02");
    const delta = bookmark("delta");
    const pages = [page([alpha, charlie]), page([delta])] as const;

    it("removes a bookmark from every loaded page", () => {
        expect(removeBookmarkFromPages(pages, "charlie")).toEqual([page([alpha]), page([delta])]);
    });

    it("inserts on the correct page by date added", () => {
        expect(insertBookmarkIntoPages(pages, bravo, "newest")).toEqual([page([alpha, bravo, charlie]), page([delta])]);
    });

    it("uses the title rather than the date to select the page", () => {
        const echo = bookmark("echo", "2024-01-04");

        expect(insertBookmarkIntoPages(pages, echo, "titleAsc")).toEqual([page([alpha, charlie]), page([delta, echo])]);
    });
});
