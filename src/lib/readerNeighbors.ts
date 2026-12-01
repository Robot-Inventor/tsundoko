import { type BookmarkListData, uniqueBookmarks } from "./bookmarkListCache";
import { type BookmarkListKeyFilter, queryKeys } from "./queryKeys";
import type { BookmarkPage } from "./bookmark";
import type { QueryClient } from "@tanstack/react-query";
import { fetchBookmarks } from "./bookmarkListFetch";

// Swiping stops at the ends of the list, so a lookup that has to pull in unloaded pages is
// bounded instead of walking an endless list behind a deep link.
const maxLookupPages = 5;
const lookupStart = 0;
const pageStep = 1;
const notFound = -1;
const firstIndex = 0;
const neighborOffset = 1;
const previousOffset = -1;
const tailOffset = -1;
const lastPageIndex = -1;

interface ReaderNeighborIds {
    next: string | null;
    prev: string | null;
}

type PageFetcher = typeof fetchBookmarks;

const findNeighborIds = (pages: readonly BookmarkPage[], id: string): ReaderNeighborIds => {
    const items = uniqueBookmarks(pages);
    const index = items.findIndex((bookmark) => bookmark.id === id);

    return {
        next: index === notFound ? null : (items.at(index + neighborOffset)?.id ?? null),
        prev: index <= firstIndex ? null : (items.at(index + previousOffset)?.id ?? null)
    };
};

const appendNextPage = async (
    fetchPage: PageFetcher,
    filter: BookmarkListKeyFilter,
    data: BookmarkListData
): Promise<BookmarkListData> => {
    const cursor = data.pages.at(lastPageIndex)?.nextCursor ?? null;
    const page = await fetchPage({
        cursor,
        query: filter.query,
        scope: filter.scope,
        sortBy: filter.sortBy,
        tag: filter.tag
    });

    return {
        pageParams: [...data.pageParams, cursor],
        pages: [...data.pages, page]
    };
};

// The reader needs the ids on both sides of the open article in the list it came from. Cached
// pages answer instantly; when the article or its neighbor sits past the fetched range, more
// pages are pulled on demand and written back so the list itself picks them up too.
const loadReaderNeighbors = async ({
    fetchPage = fetchBookmarks,
    filter,
    id,
    queryClient
}: {
    fetchPage?: PageFetcher;
    filter: BookmarkListKeyFilter;
    id: string;
    queryClient: QueryClient;
}): Promise<ReaderNeighborIds> => {
    const queryKey = queryKeys.bookmarkList(filter);
    const cachedData = queryClient.getQueryData<BookmarkListData>(queryKey);
    let data: BookmarkListData = cachedData ?? {
        pageParams: [],
        pages: []
    };

    let fetchedPages = lookupStart;

    // Appending pages only extends the list forward, so a fetch is needed while the article has
    // not been found yet or sits at the very end of the fetched range. A missing prev is the
    // genuine start of the list and never comes from a further page.
    while (fetchedPages < maxLookupPages) {
        const hasMore =
            data.pages.length === lookupStart || (data.pages.at(lastPageIndex)?.nextCursor ?? null) !== null;

        if (!hasMore) {
            break;
        }

        const items = uniqueBookmarks(data.pages);
        const index = items.findIndex((bookmark) => bookmark.id === id);

        if (index !== notFound && index < items.length + tailOffset) {
            break;
        }

        // Cursor pagination is inherently sequential: each page's cursor comes from the previous one.
        // oxlint-disable-next-line no-await-in-loop
        data = await appendNextPage(fetchPage, filter, data);
        fetchedPages += pageStep;
    }

    if (fetchedPages > lookupStart) {
        // An optimistic list write may have replaced the cached pages mid-lookup; skip the
        // write-back rather than restore a stale snapshot. The neighbors still resolve from the
        // fetched data either way.
        if (queryClient.getQueryData<BookmarkListData>(queryKey) === cachedData) {
            queryClient.setQueryData(queryKey, data);
        }
    }

    return findNeighborIds(data.pages, id);
};

export { type ReaderNeighborIds, loadReaderNeighbors };
