import { type BookmarkListKeyFilter, queryKeys } from "../lib/queryKeys";
import { type ReaderContent, loadReaderContent } from "../lib/readerContent";
import { type ReaderNeighborIds, loadReaderNeighbors } from "../lib/readerNeighbors";
import { useEffect, useMemo, useState } from "react";
import type { ReaderListContext } from "../lib/readerListContext";
import { listSortBy } from "../lib/bookmarkSort";
import { useBookmarkSort } from "./useBookmarkList";
import { useQueryClient } from "@tanstack/react-query";

const noNeighbors: ReaderNeighborIds = {
    next: null,
    prev: null
};

interface ResolvedNeighbors {
    bookmarkId: string;
    filter: BookmarkListKeyFilter;
    ids: ReaderNeighborIds;
}

const useReaderNeighbors = (bookmarkId: string, context: ReaderListContext): ReaderNeighborIds => {
    const queryClient = useQueryClient();
    const { query, readingTime, scope, tag } = context;
    const scopeSortBy = useBookmarkSort(scope);
    const sortBy = scopeSortBy === null ? null : listSortBy(query, scopeSortBy);
    const filter = useMemo<BookmarkListKeyFilter | null>(() => {
        if (sortBy === null) {
            return null;
        }

        return {
            query,
            readingTime,
            scope,
            sortBy,
            tag
        };
    }, [query, readingTime, scope, sortBy, tag]);

    const [resolved, setResolved] = useState<ResolvedNeighbors | null>(null);

    useEffect(() => {
        if (!filter) {
            return;
        }

        let cancelled = false;

        void loadReaderNeighbors({ filter, id: bookmarkId, queryClient })
            .then((ids) => {
                if (cancelled) {
                    return;
                }

                setResolved({
                    bookmarkId,
                    filter,
                    ids
                });

                for (const id of [ids.next, ids.prev]) {
                    if (id) {
                        void queryClient
                            .query({
                                queryFn: (): Promise<ReaderContent | null> => loadReaderContent(id),
                                queryKey: queryKeys.bookmarkContent(id),
                                staleTime: "static"
                            })
                            .catch((): null => null);
                    }
                }
            })
            .catch((): null => null);

        return (): void => {
            cancelled = true;
        };
    }, [bookmarkId, filter, queryClient]);

    return resolved?.bookmarkId === bookmarkId && resolved.filter === filter ? resolved.ids : noNeighbors;
};

export { useReaderNeighbors };
