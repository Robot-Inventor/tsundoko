import {
    type ReaderContent,
    type ReaderListContext,
    type ReaderNeighborIds,
    readerListPath,
    serializeReaderListContext,
    toReaderListContext
} from "../lib/readerData";
import { type ReaderGestureState, getReaderScrollOffset } from "../lib/readerGestures";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useLocation, useNavigate, useSearch } from "@tanstack/react-router";
import type { BookmarkListResult } from "./useBookmarkList";
import { openOverlaySelector } from "../lib/swipe";
import { toBookmark } from "../lib/bookmarkClient";
import { useBookmarkActions } from "./useBookmarkActions";
import { useReaderGestures } from "./useReaderGestures";
import { useReaderNeighbors } from "./useReaderNeighbors";

type ScrollRestorationOptions = Omit<BookmarkListResult, "bookmarks" | "onRetry">;

const useReaderListScrollRestoration = (options: ScrollRestorationOptions): void => {
    const { hasNextPage, isFetchNextPageError, isFetchingNextPage, loadState, onLoadMore } = options;
    const { state } = useLocation();
    const attempted = useRef<typeof state | null>(null);

    useLayoutEffect(() => {
        const live = loadState === "ready" && !isFetchingNextPage;
        const target = state.restoredListScrollY;

        if (typeof target !== "number") return;

        const restorable = live && attempted.current !== state;
        if (!restorable) return;

        const maxScrollY = document.documentElement.scrollHeight - window.innerHeight;
        const shouldLoadMore = target > maxScrollY && hasNextPage && !isFetchNextPageError;

        if (shouldLoadMore) {
            onLoadMore();

            return;
        }

        window.scrollTo({ behavior: "instant", top: target });
        attempted.current = state;
    }, [hasNextPage, isFetchNextPageError, isFetchingNextPage, loadState, onLoadMore, state]);
};

interface ReaderNavigationState {
    context: ReaderListContext;
    gestures: ReaderGestureState;
    neighbors: ReaderNeighborIds;
}

const useReaderKeyboardNavigation = (options: {
    close: () => void;
    next: string | null;
    open: (id: string | null) => void;
    prev: string | null;
}): void => {
    const { close, next, open, prev } = options;
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent): void => {
            const { target } = event;
            const typing =
                target instanceof HTMLElement &&
                (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);

            const claimed =
                event.defaultPrevented ||
                typing ||
                event.ctrlKey ||
                event.metaKey ||
                event.altKey ||
                event.shiftKey ||
                document.querySelector(openOverlaySelector) !== null;

            if (claimed) return;

            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                event.preventDefault();
                open(event.key === "ArrowLeft" ? prev : next);
            } else if (event.key === "Escape") {
                event.preventDefault();
                close();
            }
        };

        window.addEventListener("keydown", onKeyDown);

        return (): void => {
            window.removeEventListener("keydown", onKeyDown);
        };
    }, [close, next, open, prev]);
};

const useReaderPageNavigation = (
    bookmarkId: string,
    bookmark: ReaderContent | null | undefined
): ReaderNavigationState => {
    const listSearch = useSearch({ from: "/_app/reader/$bookmarkId" });

    const context = useMemo(() => toReaderListContext(listSearch), [listSearch]);
    const navigate = useNavigate();
    const { requestAction } = useBookmarkActions();
    const search = useMemo(() => serializeReaderListContext(context), [context]);

    const open = useCallback(
        (id: string | null): void => {
            if (!id) return;

            void navigate({
                params: {
                    bookmarkId: id
                },
                search,
                state: (current) => ({
                    readerSourceGridOffset: current.readerSourceGridOffset,
                    readerSourceScrollKey: current.readerSourceScrollKey,
                    readerSourceScrollY: current.readerSourceScrollY
                }),
                to: "/reader/$bookmarkId"
            });
        },
        [navigate, search]
    );

    const close = useCallback(
        (options?: { viewTransition: false }): void => {
            void navigate({
                ...readerListPath(context),
                replace: true,
                state: (current) => ({
                    restoredListScrollKey: current.readerSourceScrollKey,
                    restoredListScrollY: current.readerSourceScrollY
                }),
                ...options
            });
        },
        [context, navigate]
    );

    const neighbors = useReaderNeighbors(bookmarkId, context);
    const gestures = useReaderGestures({
        getNeighborOffset: (direction): number => getReaderScrollOffset(neighbors[direction]),
        hasNext: neighbors.next !== null,
        hasPrev: neighbors.prev !== null,
        onArchiveAction: () => {
            if (!bookmark) return;

            const { archived, content: _content, ...saved } = bookmark;
            requestAction(archived ? "unarchive" : "archive", toBookmark(saved));
            close({ viewTransition: false });
        },
        onClose: () => {
            close({ viewTransition: false });
        },
        onNext: () => {
            open(neighbors.next);
        },
        onPrev: () => {
            open(neighbors.prev);
        }
    });

    useReaderKeyboardNavigation({
        close,
        next: neighbors.next,
        open,
        prev: neighbors.prev
    });

    return {
        context,
        gestures,
        neighbors
    };
};

export { useReaderListScrollRestoration, useReaderPageNavigation };
