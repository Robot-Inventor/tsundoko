import * as data from "../lib/readerData";
import * as gestureState from "../lib/readerGestures";
import { type BookmarkListKeyFilter, queryKeys } from "../lib/query";
import { applyKnownImageDimensions, preloadAboveFoldImages } from "../lib/readerImages";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listSortBy } from "../lib/bookmark";
import { useBookmarkSort } from "./useBookmarkList";
import { useRouter } from "@tanstack/react-router";

const readerTopOffset = 0;

const isViewTransitionActive = (): boolean =>
    typeof CSS !== "undefined" &&
    CSS.supports("selector(:active-view-transition)") &&
    document.documentElement.matches(":active-view-transition");

const useReaderContent = (id: string | null): data.ReaderContent | null | undefined => {
    const contentId = id ?? "";

    return useQuery({
        enabled: id !== null,
        queryFn: () => data.loadReaderContent(contentId),
        queryKey: queryKeys.bookmarkContent(contentId)
    }).data;
};

const useReaderImageSizes = (
    bookmark: data.ReaderContent | null | undefined,
    containerRef: React.RefObject<HTMLElement | null>
): void => {
    useEffect(() => {
        if (!bookmark?.content) return;

        let cancelled = false;

        void preloadAboveFoldImages(bookmark.content, bookmark.url).then(() => {
            const container = containerRef.current;

            if (!cancelled && container) {
                applyKnownImageDimensions(container);
            }
        });

        return (): void => {
            cancelled = true;
        };
    }, [bookmark?.content, bookmark?.url, containerRef]);
};

const useReaderScroll = (bookmarkId: string, reset: () => void): React.RefObject<HTMLHeadingElement | null> => {
    const router = useRouter();

    const headingRef = useRef<HTMLHeadingElement>(null);
    const previousId = useRef(bookmarkId);

    useEffect(
        () =>
            router.subscribe("onBeforeLoad", (event) => {
                if (event.fromLocation?.pathname === `/reader/${bookmarkId}`) {
                    gestureState.saveReaderScrollOffset(bookmarkId, window.scrollY);
                }
            }),
        [bookmarkId, router]
    );

    useLayoutEffect(() => {
        if (previousId.current === bookmarkId) return;

        const fromRelatedArticle = gestureState.isReaderTransitionSource(bookmarkId);

        const targetTop = fromRelatedArticle ? readerTopOffset : gestureState.getReaderScrollOffset(bookmarkId);
        const deferFocus = isViewTransitionActive();

        previousId.current = bookmarkId;
        gestureState.markReaderTransitionSource(bookmarkId);
        reset();

        if (deferFocus) {
            gestureState.setPendingReaderScroll(targetTop);
        }

        let cancelled = false;
        const settle = (): void => {
            if (cancelled) return;

            window.scrollTo({ behavior: "instant", top: targetTop });

            if (isViewTransitionActive()) {
                requestAnimationFrame(settle);

                return;
            }

            gestureState.clearReaderTransitionSourceElements();

            if (deferFocus) {
                headingRef.current?.focus({ preventScroll: true });
            }
        };

        requestAnimationFrame(settle);

        if (!deferFocus) {
            headingRef.current?.focus({ preventScroll: true });
        }

        return (): void => {
            cancelled = true;
            gestureState.clearPendingReaderScroll();
        };
    }, [bookmarkId, reset]);

    useEffect(() => {
        window.addEventListener("scroll", gestureState.syncReaderScrolledMark, { passive: true });

        return (): void => {
            window.removeEventListener("scroll", gestureState.syncReaderScrolledMark);
            gestureState.clearReaderScrollOffsets();
        };
    }, []);

    return headingRef;
};

interface ResolvedNeighbors {
    bookmarkId: string;
    filter: BookmarkListKeyFilter;
    ids: data.ReaderNeighborIds;
}

const noNeighbors: data.ReaderNeighborIds = {
    next: null,
    prev: null
};

const useReaderNeighbors = (bookmarkId: string, context: data.ReaderListContext): data.ReaderNeighborIds => {
    const queryClient = useQueryClient();
    const { query, readingTime, scope, tag } = context;
    const scopeSortBy = useBookmarkSort(scope);
    const sortBy = scopeSortBy === null ? null : listSortBy(query, scopeSortBy);
    const filter = useMemo<BookmarkListKeyFilter | null>(() => {
        if (sortBy === null) return null;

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
        if (!filter) return;

        let cancelled = false;

        void data
            .loadReaderNeighbors({ filter, id: bookmarkId, queryClient })
            .then((ids) => {
                if (cancelled) return;

                setResolved({ bookmarkId, filter, ids });

                for (const id of [ids.next, ids.prev]) {
                    if (id) {
                        void queryClient.query(data.readerContentQuery(id)).catch((): null => null);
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

export { useReaderContent, useReaderImageSizes, useReaderScroll, useReaderNeighbors };
