let sourceBookmarkId: string | null = null;

const leftLocationKeys = new Set<string>();

// A location left before may be re-entered by back/forward navigation, which may
// restore a deep scroll position; capping the pane height then would clamp it.
// Marking the location being left (instead of the destination) also covers the
// initial entry, which may have rendered without a transition evaluation.
const rememberLeftLocation = (locationKey: string): void => {
    leftLocationKeys.add(locationKey);
};

const shouldCapReaderPane = (destinationKey: string): boolean => !leftLocationKeys.has(destinationKey);

// Firefox clips oversized view-transition snapshots to the viewport area and paints
// them offset, so the scrolled surface capture (which anchors the full-height pane
// at the viewport) must not run there. The close transition itself still runs so
// the list keeps its dim/blur backdrop.
const isFirefoxFamily = (): boolean => /Firefox\//u.test(navigator.userAgent);

const markReaderTransitionSource = (bookmarkId: string): void => {
    sourceBookmarkId = bookmarkId;
};

const isReaderTransitionSource = (bookmarkId: string): boolean => sourceBookmarkId === bookmarkId;

const scrollThresholdPx = 0;
const viewportTop = 0;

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

    if (isFirefoxFamily()) return true;

    pane.style.setProperty("view-transition-name", "reader-card");
    const paneTop = pane.getBoundingClientRect().top;
    if (paneTop < viewportTop) {
        // Anchor the capture at the viewport without moving the visible article.
        pane.style.setProperty("top", `${(-paneTop).toString()}px`);
        for (const child of pane.children) {
            if (child instanceof HTMLElement) {
                child.style.setProperty("transform", `translateY(${paneTop.toString()}px)`);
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
    rememberLeftLocation,
    revertReaderSurfaceCapture,
    shouldCapReaderPane,
    syncReaderScrolledMark
};
