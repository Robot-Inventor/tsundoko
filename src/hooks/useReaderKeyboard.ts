import { openOverlaySelector } from "../lib/swipe";
import { useEffect } from "react";

interface ReaderKeyboardOptions {
    close: () => void;
    next: string | null;
    open: (id: string | null) => void;
    prev: string | null;
}

// Arrow keys move between articles and Escape closes the reader, mirroring the touch gestures.
const useReaderKeyboard = ({ close, next, open, prev }: ReaderKeyboardOptions): void => {
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent): void => {
            const { target } = event;
            const typing =
                target instanceof HTMLElement &&
                (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);

            // Modified arrows belong to browser and OS shortcuts; overlays keep their own Escape.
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

export { useReaderKeyboard };
