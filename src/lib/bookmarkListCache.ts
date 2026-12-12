import type { Bookmark, BookmarkPage } from "./bookmark";
import { type SortBy, compareBySortBy, insertBySortBy } from "./bookmarkSort";
import type { InfiniteData } from "@tanstack/react-query";

type BookmarkListData = InfiniteData<BookmarkPage, string | null>;

const noPage = -1;
const lastRowOffset = -1;
const noDifference = 0;

const uniqueBookmarks = (pages: readonly BookmarkPage[]): Bookmark[] => {
    const unique = new Map<string, Bookmark>();

    for (const page of pages) {
        for (const bookmark of [...page.bookmarks, ...page.related]) {
            if (!unique.has(bookmark.id)) {
                unique.set(bookmark.id, bookmark);
            }
        }
    }

    return [...unique.values()];
};

const removeBookmarkFromPages = (pages: readonly BookmarkPage[], id: string): BookmarkPage[] =>
    pages.map((page) => ({
        ...page,
        bookmarks: page.bookmarks.filter((bookmark) => bookmark.id !== id),
        related: page.related.filter((bookmark) => bookmark.id !== id)
    }));

const insertBookmarkIntoPages = (
    pages: readonly BookmarkPage[],
    bookmark: Bookmark,
    sortBy: SortBy
): BookmarkPage[] => {
    const target = pages.findIndex((page) => {
        const last = page.bookmarks.at(lastRowOffset);

        return !last || compareBySortBy(bookmark, last, sortBy) < noDifference;
    });

    const index = target === noPage ? pages.length + lastRowOffset : target;

    return pages.map((page, pageIndex) =>
        pageIndex === index
            ? {
                  ...page,
                  bookmarks: insertBySortBy(page.bookmarks, bookmark, sortBy)
              }
            : page
    );
};

export { type BookmarkListData, insertBookmarkIntoPages, removeBookmarkFromPages, uniqueBookmarks };
