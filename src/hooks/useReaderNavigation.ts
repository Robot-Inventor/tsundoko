import { type ReaderListContext, readerListPath, serializeReaderListContext } from "../lib/readerListContext";
import { useCallback, useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";

interface ReaderNavigation {
    close: () => void;
    open: (id: string | null) => void;
}

// Swiping and keyboard navigation share one destination shape: the neighbor keeps the list
// context in its URL, and closing returns to the list path with replace so the dismissed
// reader drops out of history.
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

    const close = useCallback((): void => {
        void navigate({
            ...readerListPath(context),
            replace: true,
            state: (current) => ({
                restoredListScrollKey: current.readerSourceScrollKey,
                restoredListScrollY: current.readerSourceScrollY
            })
        });
    }, [context, navigate]);

    return {
        close,
        open
    };
};

export { useReaderNavigation };
