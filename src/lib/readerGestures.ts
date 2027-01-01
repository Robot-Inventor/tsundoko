import type { RefObject } from "react";

const scrollOffsets = new Map<string, number>();

const topOffset = 0;
const scrollThresholdPx = 0;
const viewportTop = 0;
const dragActivationPx = 8;
const nativeClaimSlopPx = 4;
const commitRatio = 0.25;
const verticalCommitRatio = 0.2;
const relatedArticleItemHeightPx = 76;
const pullUpCommitItems = 1.5;
const pullUpCommitPx = relatedArticleItemHeightPx * pullUpCommitItems;
const pullUpIconRatio = 0.5;
const pullUpIconPx = pullUpCommitPx * pullUpIconRatio;
const scrollBottomTolerancePx = 1;
const edgeResistance = 0.3;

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

const markReaderTransitionSource = (bookmarkId: string): void => {
    sourceBookmarkId = bookmarkId;
};

const clearReaderTransitionSourceElements = (): void => {
    document.querySelectorAll("[data-reader-card-source]").forEach((named) => {
        named.removeAttribute("data-reader-card-source");
    });
};

const markReaderTransitionSourceElement = (bookmarkId: string, element: Element | null): void => {
    clearReaderTransitionSourceElements();
    element?.setAttribute("data-reader-card-source", "");

    markReaderTransitionSource(bookmarkId);
};

let pendingReaderScrollTop: number | null = null;

const clearPendingReaderScroll = (): void => {
    pendingReaderScrollTop = null;
};

const setPendingReaderScroll = (top: number): void => {
    pendingReaderScrollTop = top;
};

const applyPendingReaderScroll = (): void => {
    if (pendingReaderScrollTop === null) return;

    const top = pendingReaderScrollTop;
    pendingReaderScrollTop = null;

    window.scrollTo({ behavior: "instant", top });
};

const hasReaderTransitionSource = (): boolean => document.querySelector("[data-reader-card-source]") !== null;

interface ClickModifiers {
    altKey: boolean;
    button: number;
    ctrlKey: boolean;
    metaKey: boolean;
    shiftKey: boolean;
}

const primaryMouseButton = 0;

const isPlainClick = (event: ClickModifiers): boolean =>
    event.button === primaryMouseButton && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;

const isReaderTransitionSource = (bookmarkId: string): boolean => sourceBookmarkId === bookmarkId;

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

    // Firefox clips oversized view-transition snapshots to the viewport area and paints
    // them offset, so the scrolled surface capture (which anchors the full-height pane
    // at the viewport) must not run there. The close transition itself still runs so
    // the list keeps its dim/blur backdrop.
    if (/Firefox\//u.test(navigator.userAgent)) return true;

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

type GestureAxis = "horizontal" | "pullUp" | "vertical";

type GesturePhase = "committing" | "idle" | "returning";

type NeighborDirection = "next" | "prev";

type ReleaseAction = "close" | "next" | "prev" | "pullUp" | "rest";

interface ActiveGesture {
    atScrollBottomAtStart: boolean;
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
    onPullUpAction: () => boolean;
    onNext: () => void;
    onPrev: () => void;
}

interface ReaderGestureState {
    containerRef: RefObject<HTMLDivElement | null>;
    currentRef: RefObject<HTMLDivElement | null>;
    paneDirection: NeighborDirection | null;
    paneRef: RefObject<HTMLDivElement | null>;
    pullingDown: boolean;
    pullingUp: boolean;
    pullUpArmed: boolean;
    reset: () => void;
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

interface ScrollEdges {
    atBottom: boolean;
    atTop: boolean;
}

const isAtScrollBottom = (scrollY: number, innerHeight: number, scrollHeight: number): boolean =>
    scrollY + innerHeight >= scrollHeight - scrollBottomTolerancePx;

const clampPullUpOffset = (deltaY: number, height: number): number => Math.max(Math.min(deltaY, topOffset), -height);

const isPullUpArmed = (offsetY: number): boolean => -offsetY >= pullUpIconPx;

const resolveAxis = (deltaX: number, deltaY: number, { atBottom, atTop }: ScrollEdges): GestureAxis | null => {
    const horizontal = Math.abs(deltaX) > dragActivationPx && Math.abs(deltaX) > Math.abs(deltaY);

    if (horizontal) return "horizontal";

    const verticalDominant = Math.abs(deltaY) > Math.abs(deltaX);
    const closing = atTop && deltaY > dragActivationPx && verticalDominant;
    const archiving = atBottom && deltaY < -dragActivationPx && verticalDominant;

    if (closing) return "vertical";

    return archiving ? "pullUp" : null;
};

const shouldClaimNativePull = (deltaX: number, deltaY: number, { atBottom, atTop }: ScrollEdges): boolean => {
    const downward = atTop && deltaY > nativeClaimSlopPx;
    const upward = atBottom && deltaY < -nativeClaimSlopPx;

    return Math.abs(deltaY) > Math.abs(deltaX) && (downward || upward);
};

const resolveRelease = ({
    axis,
    height,
    offsetX,
    offsetY,
    width
}: {
    axis: GestureAxis;
    height: number;
    offsetX: number;
    offsetY: number;
    width: number;
}): ReleaseAction => {
    if (axis === "vertical") return offsetY >= height * verticalCommitRatio ? "close" : "rest";

    if (axis === "pullUp") return offsetY <= -pullUpCommitPx ? "pullUp" : "rest";

    if (offsetX <= -width * commitRatio) return "next";

    if (offsetX >= width * commitRatio) return "prev";

    return "rest";
};

export {
    type ActiveGesture,
    clampPullUpOffset,
    applyPendingReaderScroll,
    clearPendingReaderScroll,
    clearReaderScrollOffsets,
    clearReaderTransitionSourceElements,
    edgeResistance,
    type GestureAxis,
    type GesturePhase,
    getReaderScrollOffset,
    hasReaderTransitionSource,
    insideHorizontalScroller,
    isAtScrollBottom,
    isPlainClick,
    isPullUpArmed,
    isReaderTransitionSource,
    markReaderTransitionSource,
    markReaderTransitionSourceElement,
    type NeighborDirection,
    prepareReaderSurfaceCapture,
    pullUpIconPx,
    type ReaderGestureOptions,
    type ReaderGestureState,
    type ReleaseAction,
    rememberLeftLocation,
    resolveAxis,
    resolveRelease,
    revertReaderSurfaceCapture,
    saveReaderScrollOffset,
    type ScrollEdges,
    setPendingReaderScroll,
    shouldCapReaderPane,
    shouldClaimNativePull,
    syncReaderScrolledMark,
    touchByIdentifier
};
