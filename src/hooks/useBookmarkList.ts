import type { Bookmark, BookmarkListFilter, BookmarkPage, BookmarkScope } from "../lib/bookmark";
import { type SortBy, defaultSortBy } from "../lib/bookmarkSort";
import { useCallback, useEffect, useRef } from "react";
import { fetchBookmarks } from "../lib/bookmarkClient";
import { longCacheTimeMs } from "../lib/queryClient";
import { queryKeys } from "../lib/queryKeys";
import { uniqueBookmarks } from "../lib/bookmarkListCache";
import { useAccountContext } from "./useAccount";
import { useInfiniteQuery } from "@tanstack/react-query";

type LoadState = "error" | "loading" | "ready";

interface BookmarkListResult {
    bookmarks: Bookmark[];
    hasNextPage: boolean;
    isFetchNextPageError: boolean;
    isFetchingNextPage: boolean;
    loadState: LoadState;
    onLoadMore: () => void;
    onRetry: () => void;
}

interface UseBookmarkListInput extends BookmarkListFilter {
    onSettled?: (query: string) => void;
    onSortStart?: () => void;
    sortBy: SortBy | null;
}

const firstPageCursor: string | null = null;

const useBookmarkList = ({
    onSettled,
    onSortStart,
    query,
    readingTime,
    scope,
    sortBy,
    tag = ""
}: UseBookmarkListInput): BookmarkListResult => {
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
        enabled: sortBy !== null,
        gcTime: longCacheTimeMs,
        getNextPageParam: (lastPage) => lastPage.nextCursor,
        initialPageParam: firstPageCursor,
        queryFn: ({ pageParam }: { pageParam: string | null }): Promise<BookmarkPage> =>
            fetchBookmarks({
                cursor: pageParam,
                query,
                readingTime: readingTime ?? null,
                scope,
                sortBy: sortBy ?? defaultSortBy,
                tag
            }),
        queryKey: queryKeys.bookmarkList({
            query,
            readingTime: readingTime ?? null,
            scope,
            sortBy: sortBy ?? defaultSortBy,
            tag
        })
    });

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

    const settledState = isError && !data?.pages.length ? "error" : "ready";

    return {
        bookmarks: data ? uniqueBookmarks(data.pages) : [],
        hasNextPage,
        isFetchNextPageError,
        isFetchingNextPage,
        loadState: isPending ? "loading" : settledState,
        onLoadMore: loadMore,
        onRetry: retry
    };
};

const useBookmarkSort = (scope: BookmarkScope): SortBy | null => {
    const { account, failed } = useAccountContext();
    const savedSort = scope === "archived" ? account?.sortByArchived : account?.sortByActive;

    return savedSort ?? (failed ? defaultSortBy : null);
};

export { type BookmarkListResult, useBookmarkList, useBookmarkSort };
