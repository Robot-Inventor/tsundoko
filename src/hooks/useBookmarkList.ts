import type { Bookmark, BookmarkListFilter, BookmarkPage } from "../lib/bookmark";
import { type SortBy, defaultSortBy } from "../lib/bookmarkSort";
import { useCallback, useEffect, useRef } from "react";
import { fetchBookmarks } from "../lib/bookmarkListFetch";
import { longCacheTimeMs } from "../lib/queryClient";
import { queryKeys } from "../lib/queryKeys";
import { uniqueBookmarks } from "../lib/bookmarkListCache";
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
