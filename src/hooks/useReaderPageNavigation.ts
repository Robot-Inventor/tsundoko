import { type ReaderListContext, toReaderListContext } from "../lib/readerListContext";
import type { ReaderGestureState } from "../lib/readerGestures";
import type { ReaderNeighborIds } from "../lib/readerNeighbors";
import { getReaderScrollOffset } from "../lib/readerScroll";
import { useMemo } from "react";
import { useReaderGestures } from "./useReaderGestures";
import { useReaderKeyboard } from "./useReaderKeyboard";
import { useReaderNavigation } from "./useReaderNavigation";
import { useReaderNeighbors } from "./useReaderNeighbors";
import { useSearch } from "@tanstack/react-router";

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

export { useReaderPageNavigation };
