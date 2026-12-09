import { clearReaderScrollOffsets, getReaderScrollOffset, saveReaderScrollOffset } from "../lib/readerScroll";
import { useEffect, useLayoutEffect, useRef } from "react";
import { markReaderTransitionSource } from "../lib/readerTransition";
import { useRouter } from "@tanstack/react-router";

const scrollThresholdPx = 0;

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

    // The card-to-pane pair only morphs while the reader is unscrolled; a scrolled close then fades
    // the full-screen view away instead of flying in from above the viewport. The attribute starts
    // absent (paired), which is the entry state, and scroll events — including the restore that runs
    // a frame after an article switch — keep it current.
    useEffect(() => {
        const markPaneScrolled = (): void => {
            headingRef.current
                ?.closest("[data-reader-pane]")
                ?.toggleAttribute("data-reader-scrolled", window.scrollY > scrollThresholdPx);
        };

        window.addEventListener("scroll", markPaneScrolled, { passive: true });

        return (): void => {
            window.removeEventListener("scroll", markPaneScrolled);
        };
    }, []);

    useEffect(() => clearReaderScrollOffsets, []);

    return headingRef;
};

export { useReaderScroll };
