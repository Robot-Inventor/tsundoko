import { type BookmarkListData, uniqueBookmarks } from "./bookmarkListCache";
import { type BookmarkListKeyFilter, queryKeys } from "./queryKeys";
import type { BookmarkPage } from "./bookmark";
import type { QueryClient } from "@tanstack/react-query";
import { fetchBookmarks } from "./bookmarkClient";

const maxLookupPages = 5;
const lookupStart = 0;
const pageStep = 1;
const notFound = -1;
const neighborOffset = 1;
const previousOffset = -1;
const lastPageIndex = -1;

interface ReaderNeighborIds {
    next: string | null;
    prev: string | null;
}

type PageFetcher = typeof fetchBookmarks;

const findNeighborIds = (pages: readonly BookmarkPage[], id: string): ReaderNeighborIds => {
    const items = uniqueBookmarks(pages);
    const index = items.findIndex((bookmark) => bookmark.id === id);

    if (index === notFound) {
        return {
            next: null,
            prev: null
        };
    }

    return {
        next: items[index + neighborOffset]?.id ?? null,
        prev: items[index + previousOffset]?.id ?? null
    };
};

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
    const pages = [...(cachedData?.pages ?? [])];
    const pageParams = [...(cachedData?.pageParams ?? [])];
    let ids = findNeighborIds(pages, id);

    for (let fetched = lookupStart; ids.next === null && fetched < maxLookupPages; fetched += pageStep) {
        const cursor = pages.at(lastPageIndex)?.nextCursor ?? null;
        if (cursor === null && pages.length) {
            break;
        }

        // oxlint-disable-next-line no-await-in-loop -- Each page supplies the cursor for the next.
        pages.push(await fetchPage({ ...filter, cursor }));
        pageParams.push(cursor);
        ids = findNeighborIds(pages, id);
    }

    if (
        pages.length !== (cachedData?.pages.length ?? lookupStart) &&
        queryClient.getQueryData<BookmarkListData>(queryKey) === cachedData
    ) {
        queryClient.setQueryData(queryKey, { pageParams, pages });
    }

    return ids;
};

export { type ReaderNeighborIds, loadReaderNeighbors };
