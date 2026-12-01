import type { RefObject } from "react";

// Thresholds follow the row-swipe idiom: 8px separates taps from drags, a quarter of the width
// commits to a neighbor, and a fifth of the viewport height commits to closing.
const dragActivationPx = 8;
// The close pull must claim the gesture before the browser's own pan slop does, or touchmoves
// arrive non-cancelable and the pull double-moves with native overscroll.
const nativeClaimSlopPx = 4;
const commitRatio = 0.25;
const closeCommitRatio = 0.2;
// Dragging toward a missing neighbor still follows the finger, softened like a rubber band.
const edgeResistance = 0.3;
const firstTouchIndex = 0;
const indexStep = 1;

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

// One touch drag carries several changed touches over its lifetime; pick the one that started
// the gesture so a second landing finger cannot hijack the offsets.
const touchByIdentifier = (event: TouchEvent, identifier: number): Touch | null => {
    for (let index = firstTouchIndex; index < event.changedTouches.length; index += indexStep) {
        const touch = event.changedTouches.item(index);

        if (touch?.identifier === identifier) {
            return touch;
        }
    }

    return null;
};

const resolveAxis = (deltaX: number, deltaY: number, atScrollTop: boolean): GestureAxis | null => {
    const horizontal = Math.abs(deltaX) > dragActivationPx && Math.abs(deltaX) > Math.abs(deltaY);

    // Only the very top of a scroll-locked page claims the downward pull; anywhere else vertical
    // movement stays with the browser so reading still scrolls.
    const vertical = atScrollTop && deltaY > dragActivationPx && Math.abs(deltaY) > Math.abs(deltaX);

    if (horizontal) {
        return "horizontal";
    }

    if (vertical) {
        return "vertical";
    }

    return null;
};

// At the scroll top a dominant downward drag can never be native scrolling, so the reader may
// keep it away from pull-to-refresh and rubber banding before the browser claims the pan.
const shouldClaimNativePull = (deltaX: number, deltaY: number, atScrollTop: boolean): boolean =>
    atScrollTop && deltaY > nativeClaimSlopPx && Math.abs(deltaY) > Math.abs(deltaX);

// The caller still checks that the neighbor exists: a commit toward a missing edge falls back
// to rest there.
const resolveRelease = ({ axis, height, offsetX, offsetY, width }: ReleaseInput): ReleaseAction => {
    if (axis === "horizontal") {
        if (offsetX <= -width * commitRatio) {
            return "next";
        }

        if (offsetX >= width * commitRatio) {
            return "prev";
        }

        return "rest";
    }

    if (offsetY >= height * closeCommitRatio) {
        return "close";
    }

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
    resolveAxis,
    resolveRelease,
    shouldClaimNativePull,
    touchByIdentifier
};
