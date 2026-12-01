import {
    type Bookmark,
    type BookmarkListFilter,
    type BookmarkPage,
    type SavedBookmark,
    bookmarkPageSize
} from "./bookmark";
import type { SortBy } from "./bookmarkSort";
import { bookmarkClient } from "./bookmarkClient";

const toBookmark = (bookmark: SavedBookmark): Bookmark => ({
    ...bookmark,
    addedAt: new Date(bookmark.addedAt),
    publishedAt: bookmark.publishedAt ? new Date(bookmark.publishedAt) : null
});

const fetchBookmarks = async ({
    cursor,
    query,
    scope,
    sortBy,
    tag = ""
}: BookmarkListFilter & { cursor: string | null; sortBy: SortBy }): Promise<BookmarkPage> => {
    const response = await bookmarkClient.api.bookmarks.$get({
        query: {
            cursor: cursor ?? "",
            limit: String(bookmarkPageSize),
            // oxlint-disable-next-line id-length -- "q" is the search parameter name defined by the API.
            q: query,
            scope,
            sortBy,
            tag
        }
    });

    if (!response.ok) {
        throw new Error("Could not load bookmarks.");
    }

    const page = await response.json();

    return {
        bookmarks: page.bookmarks.map(toBookmark),
        nextCursor: page.nextCursor,
        related: page.related.map(toBookmark)
    };
};

export { fetchBookmarks };
