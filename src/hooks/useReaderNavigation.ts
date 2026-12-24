import { type ReaderGestureState, getReaderScrollOffset } from "../lib/readerGestures";
import {
    type ReaderListContext,
    type ReaderNeighborIds,
    readerListPath,
    serializeReaderListContext,
    toReaderListContext
} from "../lib/readerData";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useLocation, useNavigate, useSearch } from "@tanstack/react-router";
import type { BookmarkListResult } from "./useBookmarkList";
import { openOverlaySelector } from "../lib/swipe";
import { useReaderGestures } from "./useReaderGestures";
import { useReaderNeighbors } from "./useReaderNeighbors";

interface ReaderNavigation {
    // viewTransition: false opts out of the reader-to-list morph; the swipe-down close already
    // animates itself via the slide-down reveal. Omitting it keeps the router's transition types.
    close: (options?: { viewTransition: false }) => void;
    open: (id: string | null) => void;
}

const useReaderNavigation = (context: ReaderListContext): ReaderNavigation => {
    const navigate = useNavigate();
    const search = useMemo(() => serializeReaderListContext(context), [context]);

    const open = useCallback(
        (id: string | null): void => {
            if (!id) {
                return;
            }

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
            // Omitting the option lets the router's defaultViewTransition decide, whose types
            // callback prepares the scrolled close morph; the gesture close opts out with false.
            const transitionOptions = options
                ? {
                      viewTransition: options.viewTransition
                  }
                : {};

            void navigate({
                ...readerListPath(context),
                replace: true,
                state: (current) => ({
                    restoredListScrollKey: current.readerSourceScrollKey,
                    restoredListScrollY: current.readerSourceScrollY
                }),
                ...transitionOptions
            });
        },
        [context, navigate]
    );

    return {
        close,
        open
    };
};

type ScrollRestorationOptions = Omit<BookmarkListResult, "bookmarks" | "onRetry">;

const useReaderListScrollRestoration = ({
    hasNextPage,
    isFetchNextPageError,
    isFetchingNextPage,
    loadState,
    onLoadMore
}: ScrollRestorationOptions): void => {
    const { state } = useLocation();
    const attempted = useRef<typeof state | null>(null);

    useLayoutEffect(() => {
        const { restoredListScrollY: target } = state;
        const listReady = loadState === "ready" && !isFetchingNextPage;

        const needsRestore = typeof target === "number" && attempted.current !== state;

        if (!needsRestore || !listReady) {
            return;
        }

        const maxScrollY = document.documentElement.scrollHeight - window.innerHeight;
        const needsMoreRows = target > maxScrollY && hasNextPage && !isFetchNextPageError;

        if (needsMoreRows) {
            onLoadMore();

            return;
        }

        window.scrollTo({ behavior: "instant", top: target });
        attempted.current = state;
    }, [hasNextPage, isFetchNextPageError, isFetchingNextPage, loadState, onLoadMore, state]);
};

interface ReaderKeyboardOptions {
    close: () => void;
    next: string | null;
    open: (id: string | null) => void;
    prev: string | null;
}

const useReaderKeyboard = ({ close, next, open, prev }: ReaderKeyboardOptions): void => {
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

            if (claimed) {
                return;
            }

            if (event.key === "ArrowLeft") {
                event.preventDefault();
                open(prev);
            } else if (event.key === "ArrowRight") {
                event.preventDefault();
                open(next);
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

interface ReaderNavigationState {
    context: ReaderListContext;
    gestures: ReaderGestureState;
    neighbors: ReaderNeighborIds;
}

const useReaderPageNavigation = (bookmarkId: string): ReaderNavigationState => {
    const listSearch = useSearch({ from: "/app/reader/$bookmarkId" });

    const context = useMemo(() => toReaderListContext(listSearch), [listSearch]);
    const { close, open } = useReaderNavigation(context);
    const neighbors = useReaderNeighbors(bookmarkId, context);
    const gestures = useReaderGestures({
        getNeighborOffset: (direction): number => getReaderScrollOffset(neighbors[direction]),
        hasNext: neighbors.next !== null,
        hasPrev: neighbors.prev !== null,
        onClose: (): void => {
            close({ viewTransition: false });
        },
        onNext: (): void => {
            open(neighbors.next);
        },
        onPrev: (): void => {
            open(neighbors.prev);
        }
    });

    useReaderKeyboard({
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
