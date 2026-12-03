import type { RefObject } from "react";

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

// How far to shift the neighbor pane's content so it shows the target article from `targetOffset`
// while the window itself stays at `scrollTop`.
const paneContentOffset = (scrollTop: number, targetOffset: number): number => scrollTop - targetOffset;

const resolveRelease = ({ axis, height, offsetX, offsetY, width }: ReleaseInput): ReleaseAction => {
    if (axis === "vertical") return offsetY >= height * closeCommitRatio ? "close" : "rest";

    if (offsetX <= -width * commitRatio) return "next";

    if (offsetX >= width * commitRatio) return "prev";

    return "rest";
};

export {
    type ActiveGesture,
    type GestureAxis,
    type GesturePhase,
    type NeighborDirection,
    type ReaderGestureOptions,
    type ReaderGestureState,
    type ReleaseAction,
    edgeResistance,
    insideHorizontalScroller,
    paneContentOffset,
    resolveAxis,
    resolveRelease,
    shouldClaimNativePull,
    touchByIdentifier
};
