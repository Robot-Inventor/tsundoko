import type { Bookmark, BookmarkListFilter } from "../lib/bookmark";
import { type SortBy, defaultSortBy } from "../lib/bookmarkSort";
import { useCallback, useEffect, useRef } from "react";
import { bookmarkClient } from "../lib/bookmarkClient";
import { longCacheTimeMs } from "../lib/queryClient";
import { queryKeys } from "../lib/queryKeys";
import { useQuery } from "@tanstack/react-query";

type LoadState = "error" | "loading" | "ready";

interface UseBookmarkListResult {
    bookmarks: Bookmark[];
    loadState: LoadState;
    retry: () => void;
}

interface UseBookmarkListInput extends BookmarkListFilter {
    onSettled?: (query: string) => void;
    // Runs only when a saved sort change triggers a refetch, not on the initial load.
    onSortStart?: () => void;
    sortBy: SortBy | null;
}

const fetchBookmarks = async ({
    query,
    scope,
    sortBy,
    tag = ""
}: BookmarkListFilter & { sortBy: SortBy }): Promise<Bookmark[]> => {
    const response = await bookmarkClient.api.bookmarks.$get({
        query: {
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

    return (await response.json()).map((bookmark) => ({
        ...bookmark,
        addedAt: new Date(bookmark.addedAt),
        publishedAt: bookmark.publishedAt ? new Date(bookmark.publishedAt) : null
    }));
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
    const { data, isError, isFetching, isPending, refetch } = useQuery({
        // The account loads asynchronously; waiting avoids fetching the default order first.
        enabled: sortBy !== null,
        gcTime: longCacheTimeMs,
        queryFn: () => fetchBookmarks({ query, scope, sortBy: sortBy ?? defaultSortBy, tag }),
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

    const loadState = (): LoadState => {
        if (isPending) {
            return "loading";
        }

        if (isError) {
            return "error";
        }

        return "ready";
    };

    return {
        bookmarks: data ?? [],
        loadState: loadState(),
        retry
    };
};

export { type LoadState, useBookmarkList };
