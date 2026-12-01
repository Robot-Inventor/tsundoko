import type { Bookmark, BookmarkPage } from "./bookmark";
import { type SortBy, compareBySortBy, insertBySortBy } from "./bookmarkSort";
import type { InfiniteData } from "@tanstack/react-query";

type BookmarkListData = InfiniteData<BookmarkPage, string | null>;

const noPage = -1;
const lastRowOffset = -1;
const noDifference = 0;

// Related items ride beside the first page only, so the deduped list order is exactly what the
// rendered list shows. The reader reuses it to find the article's neighbors.
const uniqueBookmarks = (pages: readonly BookmarkPage[]): Bookmark[] => {
    const seen = new Set<string>();

    return pages.flatMap((page) =>
        [...page.bookmarks, ...page.related].filter((bookmark) => {
            if (seen.has(bookmark.id)) {
                return false;
            }

            seen.add(bookmark.id);

            return true;
        })
    );
};

const removeBookmarkFromPages = (pages: readonly BookmarkPage[], id: string): BookmarkPage[] =>
    pages.map((page) => ({
        ...page,
        bookmarks: page.bookmarks.filter((bookmark) => bookmark.id !== id),
        related: page.related.filter((bookmark) => bookmark.id !== id)
    }));

// The browser holds only the loaded pages. A bookmark that sorts after the last loaded row lands
// at the end of the last page until a refetch reconciles the list, which is close enough for the
// short-lived optimistic state.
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
