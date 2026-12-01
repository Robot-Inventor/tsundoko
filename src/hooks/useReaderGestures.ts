// oxlint-disable max-lines, max-lines-per-function -- Drag, pull-to-close, and release share one pointer stream; splitting the state machine would hide the gesture flow.
import {
    type ActiveGesture,
    type GesturePhase,
    type NeighborDirection,
    type ReaderGestureOptions,
    type ReaderGestureState,
    edgeResistance,
    resolveAxis,
    resolveRelease,
    shouldClaimNativePull,
    touchByIdentifier
} from "../lib/readerGestures";
import { exitAnimationMs, restingOffsetPx } from "../lib/swipe";
import { useEffect, useRef, useState } from "react";

// Pinch-zoom hands every pan back to the browser; the reader gesture must not fight it.
const zoomedPage = "true";
const singleTouch = 1;
const firstTouchIndex = 0;
const capturePhase = true;

// The reader drag is touch-only: pointers drive the article between its neighbors, and a pull
// down from the very top dismisses the reader onto the list it was opened from.
const useReaderGestures = ({ hasNext, hasPrev, onClose, onNext, onPrev }: ReaderGestureOptions): ReaderGestureState => {
    const containerRef = useRef<HTMLDivElement>(null);
    const currentRef = useRef<HTMLDivElement>(null);
    const paneRef = useRef<HTMLDivElement>(null);
    const [paneDirection, setPaneDirection] = useState<NeighborDirection | null>(null);
    const [pullingDown, setPullingDown] = useState(false);
    const gesture = useRef<ActiveGesture | null>(null);
    const offset = useRef({
        x: restingOffsetPx,
        y: restingOffsetPx
    });

    const phase = useRef<GesturePhase>("idle");
    const suppressClick = useRef(false);
    const pendingTimer = useRef<number | null>(null);
    const callbacks = useRef({
        hasNext,
        hasPrev,
        onClose,
        onNext,
        onPrev
    });

    useEffect(() => {
        callbacks.current = {
            hasNext,
            hasPrev,
            onClose,
            onNext,
            onPrev
        };
    });

    // The panes and the article are moved by direct style writes: a React state update per
    // touch event would re-render the whole rendered article on every finger move.
    const applyOffset = (x: number, y: number): void => {
        offset.current = {
            x,
            y
        };

        const transform = `translate(${x.toString()}px, ${y.toString()}px)`;
        containerRef.current?.style.setProperty("--reader-pull", `${y.toString()}px`);
        containerRef.current?.style.setProperty("--reader-slide", `${x.toString()}px`);

        if (currentRef.current) {
            currentRef.current.style.transform = transform;
        }
    };

    const applyTransition = (draggingNow: boolean): void => {
        const transition = draggingNow ? "none" : `transform ${exitAnimationMs.toString()}ms ease-out`;
        const revealDuration = draggingNow ? "0ms" : `${exitAnimationMs.toString()}ms`;
        containerRef.current?.style.setProperty("--reader-reveal-duration", revealDuration);

        for (const element of [currentRef.current, paneRef.current]) {
            if (element) {
                element.style.transition = transition;
            }
        }
    };

    // The route does not remount this page when the bookmark id changes, so every committed
    // gesture must hand the machine back to rest or swiping would die after the first swipe.
    const reset = (): void => {
        if (pendingTimer.current !== null) {
            window.clearTimeout(pendingTimer.current);
            pendingTimer.current = null;
        }

        gesture.current = null;
        phase.current = "idle";
        applyTransition(true);
        applyOffset(restingOffsetPx, restingOffsetPx);
        setPaneDirection(null);
        setPullingDown(false);
    };

    // The pane stays mounted through the return so it slides back out with the article.
    const returnToRest = (): void => {
        phase.current = "returning";
        applyTransition(false);
        applyOffset(restingOffsetPx, restingOffsetPx);
        pendingTimer.current = window.setTimeout(() => {
            phase.current = "idle";
            setPaneDirection(null);
            setPullingDown(false);
        }, exitAnimationMs);
    };

    const commit = (x: number, y: number, go: () => void): void => {
        phase.current = "committing";
        applyTransition(false);
        applyOffset(x, y);
        pendingTimer.current = window.setTimeout(go, exitAnimationMs);
    };

    useEffect(() => {
        const container = containerRef.current;

        if (!container) {
            return;
        }

        const onTouchStart = (event: TouchEvent): void => {
            const armed =
                phase.current === "idle" &&
                event.touches.length === singleTouch &&
                document.documentElement.dataset["zoomed"] !== zoomedPage;

            if (!armed) {
                // A second finger (pinch) must not leave the article stuck at a half-drag offset.
                if (gesture.current) {
                    gesture.current = null;
                    returnToRest();
                }

                return;
            }

            const touch = event.changedTouches.item(firstTouchIndex);

            if (!touch) {
                return;
            }

            const { clientX, clientY, identifier } = touch;

            suppressClick.current = false;
            gesture.current = {
                axis: null,
                identifier,
                startX: clientX,
                startY: clientY
            };
        };

        // oxlint-disable-next-line max-statements -- One pointer stream drives the whole gesture; the branches are the state machine.
        const onTouchMove = (event: TouchEvent): void => {
            const { current } = gesture;

            if (!current) {
                return;
            }

            const touch = touchByIdentifier(event, current.identifier);

            if (!touch) {
                return;
            }

            const deltaX = touch.clientX - current.startX;
            const deltaY = touch.clientY - current.startY;

            // Passive touchmove cannot cancel; claiming the pull before the browser's own slop
            // keeps pull-to-refresh and rubber banding out of the race entirely.
            if (event.cancelable && shouldClaimNativePull(deltaX, deltaY, window.scrollY <= restingOffsetPx)) {
                event.preventDefault();
            }

            if (current.axis === null) {
                const axis = resolveAxis(deltaX, deltaY, window.scrollY <= restingOffsetPx);

                if (!axis) {
                    return;
                }

                current.axis = axis;
                // A drag that moved must not also activate the link under the finger, mirroring
                // the row swipe.
                suppressClick.current = true;
                applyTransition(true);

                if (axis === "horizontal") {
                    setPaneDirection(deltaX < restingOffsetPx ? "next" : "prev");
                } else {
                    setPullingDown(true);
                }
            }

            if (current.axis === "vertical") {
                if (event.cancelable) {
                    event.preventDefault();
                }

                applyOffset(restingOffsetPx, Math.max(deltaY, restingOffsetPx));

                return;
            }

            const direction: NeighborDirection = deltaX < restingOffsetPx ? "next" : "prev";
            const hasNeighbor = direction === "next" ? callbacks.current.hasNext : callbacks.current.hasPrev;

            setPaneDirection(direction);
            applyOffset(hasNeighbor ? deltaX : deltaX * edgeResistance, restingOffsetPx);
        };

        // oxlint-disable-next-line max-statements -- Release routes through every commit target; the branches are the state machine.
        const settle = (event: TouchEvent, cancelled: boolean): void => {
            const { current } = gesture;

            if (!current) {
                return;
            }

            const touch = touchByIdentifier(event, current.identifier);

            if (!touch) {
                return;
            }

            gesture.current = null;

            if (current.axis === null) {
                return;
            }

            if (cancelled) {
                returnToRest();

                return;
            }

            const { offsetWidth: width } = container;
            const { x: offsetX, y: offsetY } = offset.current;
            const action = resolveRelease({
                axis: current.axis,
                height: window.innerHeight,
                offsetX,
                offsetY,
                width
            });

            if (action === "next" && callbacks.current.hasNext) {
                commit(-(paneRef.current?.offsetLeft ?? width), restingOffsetPx, () => {
                    if (callbacks.current.hasNext) {
                        callbacks.current.onNext();
                    } else {
                        reset();
                    }
                });

                return;
            }

            if (action === "prev" && callbacks.current.hasPrev) {
                commit(-(paneRef.current?.offsetLeft ?? -width), restingOffsetPx, () => {
                    if (callbacks.current.hasPrev) {
                        callbacks.current.onPrev();
                    } else {
                        reset();
                    }
                });

                return;
            }

            if (action === "close") {
                commit(restingOffsetPx, window.innerHeight, () => {
                    callbacks.current.onClose();
                });

                return;
            }

            returnToRest();
        };

        const onTouchDone = (event: TouchEvent): void => {
            settle(event, event.type === "touchcancel");
        };

        // A drag that moved must not also activate the link under the finger, mirroring the row swipe.
        const onClickCapture = (event: MouseEvent): void => {
            if (!suppressClick.current) {
                return;
            }

            event.preventDefault();
            event.stopPropagation();
            suppressClick.current = false;
        };

        container.addEventListener("touchstart", onTouchStart, { passive: true });
        container.addEventListener("touchmove", onTouchMove, { passive: false });
        container.addEventListener("touchend", onTouchDone, { passive: true });
        container.addEventListener("touchcancel", onTouchDone, { passive: true });
        container.addEventListener("click", onClickCapture, capturePhase);

        return (): void => {
            container.removeEventListener("touchstart", onTouchStart);
            container.removeEventListener("touchmove", onTouchMove);
            container.removeEventListener("touchend", onTouchDone);
            container.removeEventListener("touchcancel", onTouchDone);
            container.removeEventListener("click", onClickCapture, capturePhase);
            // A timer that fires after the reader went away must not navigate the next page.
            if (pendingTimer.current !== null) {
                window.clearTimeout(pendingTimer.current);
            }
        };
    }, []);

    return {
        containerRef,
        currentRef,
        paneDirection,
        paneRef,
        pullingDown,
        reset
    };
};

export { type NeighborDirection, useReaderGestures };
