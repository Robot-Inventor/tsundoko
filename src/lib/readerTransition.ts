// The id of the article whose card pairs with the reader pane during open/close view transitions
// (surface, title, and thumbnail are captured as separate morph groups; see index.css).
let sourceBookmarkId: string | null = null;

// The click marks its card right away so the pairing exists when the router captures the old view;
// the remembered id re-marks the card when the remounted list renders inside the close transition.
const markReaderTransitionSource = (bookmarkId: string): void => {
    sourceBookmarkId = bookmarkId;
};

// Read during render: the mark is only consumed by the next render (the list remounting on close).
const isReaderTransitionSource = (bookmarkId: string): boolean => sourceBookmarkId === bookmarkId;

// A scrolled pane's border box reaches above the viewport, so pairing it as-is would fly the close
// morph in from above the viewport. Shifting the pane box down to the viewport top while giving the
// article an opposite transform keeps every painted pixel in place, but the capture now has the
// same geometry as an unscrolled close, so the surface still shrinks into its card. The pane keeps
// data-reader-scrolled, which leaves the off-screen heading unpaired so it never flies in either.
const scrollThresholdPx = 0;

// The pane shifts down by how far its top sits above the viewport top; a pane at or below it needs
// no shift, and then only the pairing itself is restored.
const viewportTop = 0;

// Scroll events cannot keep this mark current around a transition: the capture runs before that
// frame's scroll events are dispatched, while the router's own scroll restoration runs inside the
// update callback. The router subscribes to onRendered after the restoration, which is why this is
// also called there (see router.tsx).
const syncReaderScrolledMark = (): void => {
    document
        .querySelector("[data-reader-pane]")
        ?.toggleAttribute("data-reader-scrolled", window.scrollY > scrollThresholdPx);
};

let revertReaderSurface: (() => void) | null = null;

const revertReaderSurfaceCapture = (): void => {
    revertReaderSurface?.();
    revertReaderSurface = null;
};

const prepareReaderSurfaceCapture = (): boolean => {
    revertReaderSurfaceCapture();
    syncReaderScrolledMark();

    const pane = document.querySelector<HTMLElement>("[data-reader-pane]");
    if (!pane?.hasAttribute("data-reader-scrolled")) return false;

    pane.style.setProperty("view-transition-name", "reader-card");
    const paneTop = pane.getBoundingClientRect().top;
    if (paneTop < viewportTop) {
        const shift = viewportTop - paneTop;
        const compensation = -shift;
        pane.style.setProperty("top", `${shift.toString()}px`);
        for (const child of pane.children) {
            if (child instanceof HTMLElement) {
                child.style.setProperty("transform", `translateY(${compensation.toString()}px)`);
            }
        }
    }

    revertReaderSurface = (): void => {
        pane.style.removeProperty("view-transition-name");
        pane.style.removeProperty("top");
        for (const child of pane.children) {
            if (child instanceof HTMLElement) {
                child.style.removeProperty("transform");
            }
        }
    };

    return true;
};

export {
    isReaderTransitionSource,
    markReaderTransitionSource,
    prepareReaderSurfaceCapture,
    revertReaderSurfaceCapture,
    syncReaderScrolledMark
};
