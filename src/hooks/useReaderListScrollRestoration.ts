import { useLayoutEffect, useRef } from "react";
import type { LoadState } from "./useBookmarkList";
import { useLocation } from "@tanstack/react-router";

interface ScrollRestorationOptions {
    hasNextPage: boolean;
    isFetchNextPageError: boolean;
    isFetchingNextPage: boolean;
    loadState: LoadState;
    onLoadMore: () => void;
}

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

export { useReaderListScrollRestoration };
