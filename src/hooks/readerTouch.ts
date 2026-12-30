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
    setPullingUp: (pulling: boolean) => void;
    setPullUpArmed: (armed: boolean) => void;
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
        atScrollBottomAtStart: gestures.isAtScrollBottom(
            window.scrollY,
            window.innerHeight,
            document.documentElement.scrollHeight
        ),
        axis: null,
        identifier: touch.identifier,
        startX: touch.clientX,
        startY: touch.clientY
    };
};

const claimAxis = (current: gestures.ActiveGesture, axis: gestures.GestureAxis, options: ReaderTouchOptions): void => {
    current.axis = axis;
    options.suppressClick.current = true;
    options.applyTransition(true);

    if (axis === "vertical") {
        options.setPullingDown(true);
    }

    if (axis === "pullUp") {
        options.setPullingUp(true);
    }
};

const applyVerticalMove = (event: TouchEvent, deltaY: number, options: ReaderTouchOptions): void => {
    if (event.cancelable) {
        event.preventDefault();
    }

    options.applyOffset(restingOffsetPx, Math.max(deltaY, restingOffsetPx));
};

const applyPullUpMove = (event: TouchEvent, deltaY: number, options: ReaderTouchOptions): void => {
    if (event.cancelable) {
        event.preventDefault();
    }

    const offsetY = gestures.clampPullUpOffset(deltaY, window.innerHeight);
    options.applyOffset(restingOffsetPx, offsetY);
    options.setPullUpArmed(gestures.isPullUpArmed(offsetY));
};

const applyHorizontalMove = (deltaX: number, options: ReaderTouchOptions): void => {
    const { applyOffset, applyPaneScroll, callbacks, setPaneDirection } = options;
    const direction = deltaX < restingOffsetPx ? "next" : "prev";
    const hasNeighbor = direction === "next" ? callbacks.current.hasNext : callbacks.current.hasPrev;

    applyPaneScroll(direction);
    setPaneDirection(direction);
    applyOffset(hasNeighbor ? deltaX : deltaX * gestures.edgeResistance, restingOffsetPx);
};

const getScrollEdges = (): gestures.ScrollEdges => ({
    atBottom: gestures.isAtScrollBottom(window.scrollY, window.innerHeight, document.documentElement.scrollHeight),
    atTop: window.scrollY <= restingOffsetPx
});

const applyClaimedMove = (
    event: TouchEvent,
    { axis, deltaX, deltaY }: { axis: gestures.GestureAxis; deltaX: number; deltaY: number },
    options: ReaderTouchOptions
): void => {
    if (axis === "vertical") {
        applyVerticalMove(event, deltaY, options);

        return;
    }

    if (axis === "pullUp") {
        applyPullUpMove(event, deltaY, options);

        return;
    }

    applyHorizontalMove(deltaX, options);
};

const onTouchMove = (event: TouchEvent, options: ReaderTouchOptions): void => {
    const { current } = options.gesture;
    const touch = current && gestures.touchByIdentifier(event, current.identifier);

    if (!current || !touch) return;

    const deltaX = touch.clientX - current.startX;
    const deltaY = touch.clientY - current.startY;
    const scrollEdges = getScrollEdges();

    if (event.cancelable && gestures.shouldClaimNativePull(deltaX, deltaY, scrollEdges)) {
        event.preventDefault();
    }

    const axis = current.axis ?? gestures.resolveAxis(deltaX, deltaY, scrollEdges);

    if (axis === null) return;

    if (current.axis === null) {
        claimAxis(current, axis, options);

        if (axis === "pullUp" && !current.atScrollBottomAtStart) {
            current.startY = touch.clientY;

            return;
        }
    }

    applyClaimedMove(event, { axis, deltaX, deltaY }, options);
};

const finishTouch = (action: gestures.ReleaseAction, width: number, options: ReaderTouchOptions): void => {
    const { callbacks, commit, paneRef, reset, returnToRest } = options;
    if (action === "close") {
        commit(restingOffsetPx, window.innerHeight, () => {
            callbacks.current.onClose();
        });

        return;
    }

    if (action === "pullUp") {
        commit(restingOffsetPx, -window.innerHeight, () => {
            if (callbacks.current.onPullUpAction()) {
                reset();
            }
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
