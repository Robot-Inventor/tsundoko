import * as bookmark from "../lib/bookmark";
import { bookmarksInfiniteQuery, refreshBookmarkList } from "../lib/queries";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "../lib/i18n";
import { notifyError } from "../lib/client";
import { uniqueBookmarks } from "../lib/bookmarkCache";
import { useAccountContext } from "./useAccount";

const refreshToastId = "bookmark-refresh";

interface BookmarkListResult {
    bookmarks: bookmark.Bookmark[];
    hasNextPage: boolean;
    isFetchNextPageError: boolean;
    isFetchingNextPage: boolean;
    loadState: "error" | "loading" | "ready";
    onLoadMore: () => void;
    onRetry: () => void;
    refresh: () => void;
    refreshing: boolean;
}

interface UseBookmarkListInput extends bookmark.BookmarkListFilter {
    onSettled?: (query: string) => void;
    onSortStart?: () => void;
    sortBy: bookmark.SortBy | null;
}

const useBookmarkList = (options: UseBookmarkListInput): BookmarkListResult => {
    const { onSettled, onSortStart, query, readingTime, scope, sortBy, tag = "" } = options;
    const previousSortBy = useRef(sortBy);
    const sort = sortBy ?? bookmark.defaultSortBy;
    const queryClient = useQueryClient();
    const [refreshing, setRefreshing] = useState(false);
    const filter = useMemo(
        () => ({ query, readingTime: readingTime ?? null, scope, sortBy: sort, tag }),
        [query, readingTime, scope, sort, tag]
    );

    const result = useInfiniteQuery({
        ...bookmarksInfiniteQuery(filter),
        enabled: sortBy !== null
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

    const refresh = useCallback((): void => {
        if (refreshing) return;

        setRefreshing(true);

        void refreshBookmarkList(queryClient, filter)
            .catch(() => {
                notifyError(errorMessage("bookmark.refreshFailed"), refreshToastId);
            })
            .finally(() => {
                setRefreshing(false);
            });
    }, [filter, queryClient, refreshing]);

    const settledState = result.isError && !result.data?.pages.length ? "error" : "ready";

    return {
        bookmarks: result.data ? uniqueBookmarks(result.data.pages) : [],
        hasNextPage: result.hasNextPage,
        isFetchNextPageError: result.isFetchNextPageError,
        isFetchingNextPage: result.isFetchingNextPage,
        loadState: result.isPending ? "loading" : settledState,
        onLoadMore,
        onRetry,
        refresh,
        refreshing
    };
};

const useBookmarkSort = (scope: bookmark.BookmarkScope): bookmark.SortBy | null => {
    const { account, failed } = useAccountContext();
    const savedSort = scope === "archived" ? account?.sortByArchived : account?.sortByActive;

    return savedSort ?? (failed ? bookmark.defaultSortBy : null);
};

export { type BookmarkListResult, useBookmarkList, useBookmarkSort };
