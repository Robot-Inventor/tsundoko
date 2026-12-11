import { type ReaderListContext, readerListPath, serializeReaderListContext } from "../lib/readerListContext";
import { useCallback, useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";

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

export { useReaderNavigation };
