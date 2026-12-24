import type { RefObject } from "react";

const scrollOffsets = new Map<string, number>();
const topOffset = 0;

const getReaderScrollOffset = (bookmarkId: string | null): number =>
    bookmarkId === null ? topOffset : (scrollOffsets.get(bookmarkId) ?? topOffset);

const saveReaderScrollOffset = (bookmarkId: string, offset: number): void => {
    scrollOffsets.set(bookmarkId, offset);
};

const clearReaderScrollOffsets = (): void => {
    scrollOffsets.clear();
};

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

const dragActivationPx = 8;
const nativeClaimSlopPx = 4;
const commitRatio = 0.25;
const closeCommitRatio = 0.2;
const edgeResistance = 0.3;

type GestureAxis = "horizontal" | "vertical";
type GesturePhase = "committing" | "idle" | "returning";
type NeighborDirection = "next" | "prev";
type ReleaseAction = "close" | "next" | "prev" | "rest";

interface ActiveGesture {
    axis: GestureAxis | null;
    identifier: number;
    startX: number;
    startY: number;
}

interface ReaderGestureOptions {
    getNeighborOffset: (direction: NeighborDirection) => number;
    hasNext: boolean;
    hasPrev: boolean;
    onClose: () => void;
    onNext: () => void;
    onPrev: () => void;
}

interface ReaderGestureState {
    containerRef: RefObject<HTMLDivElement | null>;
    currentRef: RefObject<HTMLDivElement | null>;
    paneDirection: NeighborDirection | null;
    paneRef: RefObject<HTMLDivElement | null>;
    pullingDown: boolean;
    reset: () => void;
}

interface ReleaseInput {
    axis: GestureAxis;
    height: number;
    offsetX: number;
    offsetY: number;
    width: number;
}

const touchByIdentifier = (event: TouchEvent, identifier: number): Touch | null =>
    Array.from(event.changedTouches).find((touch) => touch.identifier === identifier) ?? null;

// Whether a touch began inside a region that pans horizontally on its own, such as a code block's
// pre; those touches belong to the native scroll, so the neighbor swipe must not claim them.
const insideHorizontalScroller = (target: EventTarget | null, container: Element): boolean => {
    let node = target instanceof Element ? target : null;

    while (node && node !== container) {
        const { clientWidth, scrollWidth } = node;
        const { overflowX } = getComputedStyle(node);
        const scrollableX = overflowX === "auto" || overflowX === "scroll";

        if (scrollableX && scrollWidth > clientWidth) return true;

        node = node.parentElement;
    }

    return false;
};

const resolveAxis = (deltaX: number, deltaY: number, atScrollTop: boolean): GestureAxis | null => {
    const horizontal = Math.abs(deltaX) > dragActivationPx && Math.abs(deltaX) > Math.abs(deltaY);
    const vertical = atScrollTop && deltaY > dragActivationPx && Math.abs(deltaY) > Math.abs(deltaX);

    if (horizontal) return "horizontal";

    return vertical ? "vertical" : null;
};

const shouldClaimNativePull = (deltaX: number, deltaY: number, atScrollTop: boolean): boolean =>
    atScrollTop && deltaY > nativeClaimSlopPx && Math.abs(deltaY) > Math.abs(deltaX);

const resolveRelease = ({ axis, height, offsetX, offsetY, width }: ReleaseInput): ReleaseAction => {
    if (axis === "vertical") return offsetY >= height * closeCommitRatio ? "close" : "rest";

    if (offsetX <= -width * commitRatio) return "next";

    if (offsetX >= width * commitRatio) return "prev";

    return "rest";
};

export {
    type ActiveGesture,
    clearReaderScrollOffsets,
    edgeResistance,
    type GesturePhase,
    getReaderScrollOffset,
    insideHorizontalScroller,
    isReaderTransitionSource,
    markReaderTransitionSource,
    type NeighborDirection,
    prepareReaderSurfaceCapture,
    type ReaderGestureOptions,
    type ReaderGestureState,
    type ReleaseAction,
    rememberLeftLocation,
    resolveAxis,
    resolveRelease,
    revertReaderSurfaceCapture,
    saveReaderScrollOffset,
    shouldCapReaderPane,
    shouldClaimNativePull,
    syncReaderScrolledMark,
    touchByIdentifier
};
