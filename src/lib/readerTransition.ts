let sourceBookmarkId: string | null = null;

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
    revertReaderSurfaceCapture,
    syncReaderScrolledMark
};
