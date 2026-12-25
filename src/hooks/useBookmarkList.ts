import * as bookmark from "../lib/bookmark";
import { longCacheTimeMs, queryKeys } from "../lib/client";
import { useCallback, useEffect, useRef } from "react";
import { fetchBookmarks } from "../lib/bookmarkClient";
import { uniqueBookmarks } from "../lib/bookmarkCache";
import { useAccountContext } from "./useAccount";
import { useInfiniteQuery } from "@tanstack/react-query";

interface BookmarkListResult {
    bookmarks: bookmark.Bookmark[];
    hasNextPage: boolean;
    isFetchNextPageError: boolean;
    isFetchingNextPage: boolean;
    loadState: "error" | "loading" | "ready";
    onLoadMore: () => void;
    onRetry: () => void;
}

interface UseBookmarkListInput extends bookmark.BookmarkListFilter {
    onSettled?: (query: string) => void;
    onSortStart?: () => void;
    sortBy: bookmark.SortBy | null;
}

const firstPageCursor: string | null = null;

const useBookmarkList = (options: UseBookmarkListInput): BookmarkListResult => {
    const { onSettled, onSortStart, query, readingTime, scope, sortBy, tag = "" } = options;
    const previousSortBy = useRef(sortBy);
    const sort = sortBy ?? bookmark.defaultSortBy;
    const filter = {
        query,
        readingTime: readingTime ?? null,
        scope,
        sortBy: sort,
        tag
    } as const;

    const result = useInfiniteQuery({
        enabled: sortBy !== null,
        gcTime: longCacheTimeMs,
        getNextPageParam: (lastPage) => lastPage.nextCursor,
        initialPageParam: firstPageCursor,
        queryFn: ({ pageParam }: { pageParam: string | null }): Promise<bookmark.BookmarkPage> =>
            fetchBookmarks({ ...filter, cursor: pageParam }),
        queryKey: queryKeys.bookmarkList(filter)
    });

    useEffect(() => {
        const previous = previousSortBy.current;
        if (previous !== null && previous !== sortBy) {
            onSortStart?.();
        }

        previousSortBy.current = sortBy;
    }, [onSortStart, sortBy]);

    const settled = !result.isFetching && (Boolean(result.data) || result.isError);

    useEffect(() => {
        if (settled) {
            onSettled?.(query);
        }
    }, [onSettled, query, settled]);

    const { refetch, fetchNextPage } = result;

    const onRetry = useCallback((): void => {
        void refetch();
    }, [refetch]);

    const onLoadMore = useCallback((): void => {
        void fetchNextPage();
    }, [fetchNextPage]);

    const settledState = result.isError && !result.data?.pages.length ? "error" : "ready";

    return {
        bookmarks: result.data ? uniqueBookmarks(result.data.pages) : [],
        hasNextPage: result.hasNextPage,
        isFetchNextPageError: result.isFetchNextPageError,
        isFetchingNextPage: result.isFetchingNextPage,
        loadState: result.isPending ? "loading" : settledState,
        onLoadMore,
        onRetry
    };
};

const useBookmarkSort = (scope: bookmark.BookmarkScope): bookmark.SortBy | null => {
    const { account, failed } = useAccountContext();
    const savedSort = scope === "archived" ? account?.sortByArchived : account?.sortByActive;

    return savedSort ?? (failed ? bookmark.defaultSortBy : null);
};

export { type BookmarkListResult, useBookmarkList, useBookmarkSort };
