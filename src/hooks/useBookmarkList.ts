import {
    type Bookmark,
    type BookmarkListFilter,
    type BookmarkPage,
    type SavedBookmark,
    bookmarkPageSize
} from "../lib/bookmark";
import { type SortBy, defaultSortBy } from "../lib/bookmarkSort";
import { useCallback, useEffect, useRef } from "react";
import { bookmarkClient } from "../lib/bookmarkClient";
import { longCacheTimeMs } from "../lib/queryClient";
import { queryKeys } from "../lib/queryKeys";
import { useInfiniteQuery } from "@tanstack/react-query";

type LoadState = "error" | "loading" | "ready";

interface UseBookmarkListResult {
    bookmarks: Bookmark[];
    hasNextPage: boolean;
    isFetchNextPageError: boolean;
    isFetchingNextPage: boolean;
    loadState: LoadState;
    loadMore: () => void;
    retry: () => void;
}

interface UseBookmarkListInput extends BookmarkListFilter {
    onSettled?: (query: string) => void;
    // Runs only when a saved sort change triggers a refetch, not on the initial load.
    onSortStart?: () => void;
    sortBy: SortBy | null;
}

const firstPageCursor: string | null = null;

// An optimistic insert that lands past the last loaded page leaves the item appended after the
// page's nextCursor, so the next page fetch can return it again. The rendered list keeps the first
// occurrence only.
const uniqueBookmarks = (pages: BookmarkPage[]): Bookmark[] => {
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

const useBookmarkList = ({
    onSettled,
    onSortStart,
    query,
    scope,
    sortBy,
    tag = ""
}: UseBookmarkListInput): UseBookmarkListResult => {
    const previousSortBy = useRef(sortBy);
    const {
        data,
        fetchNextPage,
        hasNextPage,
        isError,
        isFetchNextPageError,
        isFetching,
        isFetchingNextPage,
        isPending,
        refetch
    } = useInfiniteQuery({
        // The account loads asynchronously; waiting avoids fetching the default order first.
        enabled: sortBy !== null,
        gcTime: longCacheTimeMs,
        getNextPageParam: (lastPage) => lastPage.nextCursor,
        initialPageParam: firstPageCursor,
        queryFn: ({ pageParam }: { pageParam: string | null }): Promise<BookmarkPage> =>
            fetchBookmarks({ cursor: pageParam, query, scope, sortBy: sortBy ?? defaultSortBy, tag }),
        queryKey: queryKeys.bookmarkList({ query, scope, sortBy: sortBy ?? defaultSortBy, tag })
    });

    // A changed sort order replaces the list; the progress bar starts here, then stops when the
    // new query settles. The first settled value after the account loads is not a sort change.
    useEffect(() => {
        if (previousSortBy.current !== null && previousSortBy.current !== sortBy) {
            onSortStart?.();
        }

        previousSortBy.current = sortBy;
    }, [onSortStart, sortBy]);

    const settled = !isFetching && (Boolean(data) || isError);

    useEffect(() => {
        if (settled) {
            onSettled?.(query);
        }
    }, [onSettled, query, settled]);

    const retry = useCallback((): void => {
        void refetch();
    }, [refetch]);

    const loadMore = useCallback((): void => {
        void fetchNextPage();
    }, [fetchNextPage]);

    const loadState = (): LoadState => {
        if (isPending) {
            return "loading";
        }

        // A failed next page keeps the loaded rows on screen; its retry lives in the list footer.
        if (isError && !data?.pages.length) {
            return "error";
        }

        return "ready";
    };

    return {
        bookmarks: data ? uniqueBookmarks(data.pages) : [],
        hasNextPage,
        isFetchNextPageError,
        isFetchingNextPage,
        loadMore,
        loadState: loadState(),
        retry
    };
};

export { type LoadState, useBookmarkList };
