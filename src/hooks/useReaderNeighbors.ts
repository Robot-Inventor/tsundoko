import { type BookmarkListKeyFilter, queryKeys } from "../lib/client";
import {
    type ReaderContent,
    type ReaderListContext,
    type ReaderNeighborIds,
    loadReaderContent,
    loadReaderNeighbors,
    readerContentQuery
} from "../lib/readerData";
import {
    clearReaderScrollOffsets,
    getReaderScrollOffset,
    markReaderTransitionSource,
    saveReaderScrollOffset,
    syncReaderScrolledMark
} from "../lib/readerGestures";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listSortBy } from "../lib/bookmark";
import { useBookmarkSort } from "./useBookmarkList";
import { useRouter } from "@tanstack/react-router";

const useReaderContent = (id: string | null): ReaderContent | null | undefined =>
    useQuery({
        enabled: id !== null,
        queryFn: () => loadReaderContent(id ?? ""),
        queryKey: queryKeys.bookmarkContent(id ?? "")
    }).data;

const useReaderScroll = (bookmarkId: string, reset: () => void): React.RefObject<HTMLHeadingElement | null> => {
    const router = useRouter();

    const headingRef = useRef<HTMLHeadingElement>(null);
    const previousId = useRef(bookmarkId);

    // Saves the scroll offset when a navigation away starts; the browser clamps scrollY once the next article replaces this one.
    useEffect(
        () =>
            router.subscribe("onBeforeLoad", (event) => {
                if (event.fromLocation?.pathname === `/reader/${bookmarkId}`) {
                    saveReaderScrollOffset(bookmarkId, window.scrollY);
                }
            }),
        [bookmarkId, router]
    );

    useLayoutEffect(() => {
        if (previousId.current === bookmarkId) return;

        previousId.current = bookmarkId;
        // The close morph must target the article last shown, not the one originally clicked.
        markReaderTransitionSource(bookmarkId);
        reset();
        // A push resets window scroll after the layout effects; waiting one frame makes this restore last.
        requestAnimationFrame(() => {
            window.scrollTo({ behavior: "instant", top: getReaderScrollOffset(bookmarkId) });
        });

        headingRef.current?.focus({ preventScroll: true });
    }, [bookmarkId, reset]);

    useEffect(() => {
        window.addEventListener("scroll", syncReaderScrolledMark, { passive: true });

        return (): void => {
            window.removeEventListener("scroll", syncReaderScrolledMark);
            clearReaderScrollOffsets();
        };
    }, []);

    return headingRef;
};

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
                        void queryClient.query(readerContentQuery(id)).catch((): null => null);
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

export { useReaderContent, useReaderNeighbors, useReaderScroll };
