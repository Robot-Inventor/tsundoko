import * as gestures from "../lib/readerGestures";
import { restingOffsetPx } from "../lib/swipe";

const singleTouch = 1;
const firstTouchIndex = 0;

interface ReaderTouchOptions {
    applyOffset: (x: number, y: number) => void;
    applyPaneScroll: (direction: gestures.NeighborDirection) => void;
    applyTransition: (dragging: boolean) => void;
    callbacks: React.RefObject<gestures.ReaderGestureOptions>;
    commit: (x: number, y: number, go: () => void) => void;
    container: HTMLDivElement;
    gesture: React.RefObject<gestures.ActiveGesture | null>;
    offset: React.RefObject<{ x: number; y: number }>;
    paneRef: React.RefObject<HTMLDivElement | null>;
    phase: React.RefObject<gestures.GesturePhase>;
    reset: () => void;
    returnToRest: () => void;
    setPaneDirection: (direction: gestures.NeighborDirection) => void;
    setPullingDown: (pulling: boolean) => void;
    suppressClick: React.RefObject<boolean>;
}

const onTouchStart = (event: TouchEvent, options: ReaderTouchOptions): void => {
    const { container, gesture, phase, returnToRest, suppressClick } = options;
    const armed =
        phase.current === "idle" &&
        event.touches.length === singleTouch &&
        !gestures.insideHorizontalScroller(event.target, container) &&
        document.documentElement.dataset["zoomed"] !== "true";

    if (!armed) {
        if (!gesture.current) return;

        gesture.current = null;
        returnToRest();

        return;
    }

    const touch = event.changedTouches.item(firstTouchIndex);

    if (!touch) return;

    suppressClick.current = false;
    gesture.current = {
        axis: null,
        identifier: touch.identifier,
        startX: touch.clientX,
        startY: touch.clientY
    };
};

const claimAxis = (
    current: gestures.ActiveGesture,
    axis: gestures.ActiveGesture["axis"],
    options: ReaderTouchOptions
): boolean => {
    if (!axis) return false;

    current.axis = axis;
    options.suppressClick.current = true;
    options.applyTransition(true);

    if (axis === "vertical") {
        options.setPullingDown(true);
    }

    return true;
};

const onTouchMove = (event: TouchEvent, options: ReaderTouchOptions): void => {
    const { applyOffset, applyPaneScroll, callbacks, gesture, setPaneDirection } = options;
    const { current } = gesture;
    const touch = current && gestures.touchByIdentifier(event, current.identifier);

    if (!current || !touch) return;

    const deltaX = touch.clientX - current.startX;
    const deltaY = touch.clientY - current.startY;

    if (event.cancelable && gestures.shouldClaimNativePull(deltaX, deltaY, window.scrollY <= restingOffsetPx)) {
        event.preventDefault();
    }

    if (
        current.axis === null &&
        !claimAxis(current, gestures.resolveAxis(deltaX, deltaY, window.scrollY <= restingOffsetPx), options)
    ) {
        return;
    }

    if (current.axis === "vertical") {
        if (event.cancelable) {
            event.preventDefault();
        }

        applyOffset(restingOffsetPx, Math.max(deltaY, restingOffsetPx));

        return;
    }

    const direction = deltaX < restingOffsetPx ? "next" : "prev";
    const hasNeighbor = direction === "next" ? callbacks.current.hasNext : callbacks.current.hasPrev;

    applyPaneScroll(direction);
    setPaneDirection(direction);
    applyOffset(hasNeighbor ? deltaX : deltaX * gestures.edgeResistance, restingOffsetPx);
};

const finishTouch = (action: gestures.ReleaseAction, width: number, options: ReaderTouchOptions): void => {
    const { callbacks, commit, paneRef, reset, returnToRest } = options;
    if (action === "close") {
        commit(restingOffsetPx, window.innerHeight, () => {
            callbacks.current.onClose();
        });

        return;
    }

    if (action === "next" || action === "prev") {
        const next = action === "next";
        const availability = next ? "hasNext" : "hasPrev";

        if (callbacks.current[availability]) {
            const paneLeft = paneRef.current?.offsetLeft ?? (next ? width : -width);
            commit(-paneLeft, restingOffsetPx, () => {
                const latest = callbacks.current;

                if (latest[availability]) {
                    (next ? latest.onNext : latest.onPrev)();
                } else {
                    reset();
                }
            });

            return;
        }
    }

    returnToRest();
};

const settle = (event: TouchEvent, cancelled: boolean, options: ReaderTouchOptions): void => {
    const { container, gesture, offset, returnToRest } = options;
    const { current } = gesture;

    if (!current || !gestures.touchByIdentifier(event, current.identifier)) return;

    gesture.current = null;

    if (current.axis === null) return;

    if (cancelled) {
        returnToRest();

        return;
    }

    const width = container.offsetWidth;
    const { x: offsetX, y: offsetY } = offset.current;
    const action = gestures.resolveRelease({ axis: current.axis, height: window.innerHeight, offsetX, offsetY, width });

    finishTouch(action, width, options);
};

const attachReaderTouch = (options: ReaderTouchOptions): AbortController => {
    const { container, suppressClick } = options;

    const onTouchDone = (event: TouchEvent): void => {
        settle(event, event.type === "touchcancel", options);
    };

    const onClickCapture = (event: MouseEvent): void => {
        if (!suppressClick.current) return;

        event.preventDefault();
        event.stopPropagation();
        suppressClick.current = false;
    };

    const controller = new AbortController();
    const { signal } = controller;
    container.addEventListener(
        "touchstart",
        (event) => {
            onTouchStart(event, options);
        },
        { passive: true, signal }
    );

    container.addEventListener(
        "touchmove",
        (event) => {
            onTouchMove(event, options);
        },
        { passive: false, signal }
    );

    container.addEventListener("touchend", onTouchDone, { passive: true, signal });
    container.addEventListener("touchcancel", onTouchDone, { passive: true, signal });
    container.addEventListener("click", onClickCapture, { capture: true, signal });

    return controller;
};

export { attachReaderTouch };
