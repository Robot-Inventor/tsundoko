import { clearReaderScrollOffsets, getReaderScrollOffset, saveReaderScrollOffset } from "../lib/readerScroll";
import { markReaderTransitionSource, syncReaderScrolledMark } from "../lib/readerTransition";
import { useEffect, useLayoutEffect, useRef } from "react";
import { useRouter } from "@tanstack/react-router";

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

    // The pane keeps this attribute while scrolled so the off-screen heading never pairs with a
    // card title, and readerTransition.ts reads it to capture a viewport-anchored pane surface on
    // close. The attribute starts absent (paired), which is the entry state — the window still
    // carries the list's scroll offset while the reader mounts, and the router scrolls to top
    // afterwards — and scroll events keep it current while reading.
    useEffect(() => {
        window.addEventListener("scroll", syncReaderScrolledMark, { passive: true });

        return (): void => {
            window.removeEventListener("scroll", syncReaderScrolledMark);
        };
    }, []);

    useEffect(() => clearReaderScrollOffsets, []);

    return headingRef;
};

export { useReaderScroll };
