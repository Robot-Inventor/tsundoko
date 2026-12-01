import { type BookmarkListKeyFilter, queryKeys } from "../lib/queryKeys";
import { type ReaderContent, loadReaderContent } from "../lib/readerContent";
import { type ReaderNeighborIds, loadReaderNeighbors } from "../lib/readerNeighbors";
import { type SortBy, defaultSortBy, listSortBy } from "../lib/bookmarkSort";
import { useEffect, useMemo, useState } from "react";
import type { ReaderListContext } from "../lib/readerListContext";
import { useAccountContext } from "./useAccount";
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

// Swiping needs the neighbor ids, and the panes need their bodies before the finger arrives.
const useReaderNeighbors = (bookmarkId: string, context: ReaderListContext): ReaderNeighborIds => {
    const queryClient = useQueryClient();
    const { account, failed } = useAccountContext();
    const { query, scope, tag } = context;

    const resolveScopeSortBy = (): SortBy | null => {
        if (account) {
            return scope === "archived" ? account.sortByArchived : account.sortByActive;
        }

        return failed ? defaultSortBy : null;
    };

    // The same sort decision the list pages make: search results keep their relevance order.
    const scopeSortBy = resolveScopeSortBy();
    const sortBy = scopeSortBy === null ? null : listSortBy(query, scopeSortBy);
    const filter = useMemo<BookmarkListKeyFilter | null>(() => {
        if (sortBy === null) {
            return null;
        }

        return {
            query,
            scope,
            sortBy,
            tag
        };
    }, [query, scope, sortBy, tag]);

    const [resolved, setResolved] = useState<ResolvedNeighbors | null>(null);

    useEffect(() => {
        if (!filter) {
            return;
        }

        let cancelled = false;

        // An unreachable list leaves the reader without neighbors; the article still renders.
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
                        // query replaces the deprecated prefetchQuery; a saved article body never changes.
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
