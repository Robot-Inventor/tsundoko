// oxlint-disable max-lines, max-lines-per-function -- Drag, pull-to-close, and release share one pointer stream; splitting the state machine would hide the gesture flow.

import {
    type ActiveGesture,
    type GesturePhase,
    type NeighborDirection,
    type ReaderGestureOptions,
    type ReaderGestureState,
    edgeResistance,
    insideHorizontalScroller,
    paneContentOffset,
    resolveAxis,
    resolveRelease,
    shouldClaimNativePull,
    touchByIdentifier
} from "../lib/readerGestures";
import { exitAnimationMs, restingOffsetPx } from "../lib/swipe";
import { useEffect, useRef, useState } from "react";

const zoomedPage = "true";
const singleTouch = 1;
const firstTouchIndex = 0;

const useReaderGestures = ({
    getNeighborOffset,
    hasNext,
    hasPrev,
    onClose,
    onNext,
    onPrev
}: ReaderGestureOptions): ReaderGestureState => {
    const containerRef = useRef<HTMLDivElement>(null);
    const currentRef = useRef<HTMLDivElement>(null);
    const paneRef = useRef<HTMLDivElement>(null);
    const [paneDirection, setPaneDirection] = useState<NeighborDirection | null>(null);
    const [pullingDown, setPullingDown] = useState(false);
    const gesture = useRef<ActiveGesture | null>(null);
    const offset = useRef({ x: restingOffsetPx, y: restingOffsetPx });
    const phase = useRef<GesturePhase>("idle");
    const suppressClick = useRef(false);
    const pendingTimer = useRef<number | null>(null);
    const callbacks = useRef({ getNeighborOffset, hasNext, hasPrev, onClose, onNext, onPrev });

    useEffect(() => {
        callbacks.current = {
            getNeighborOffset,
            hasNext,
            hasPrev,
            onClose,
            onNext,
            onPrev
        };
    });

    const applyOffset = (x: number, y: number): void => {
        offset.current = {
            x,
            y
        };

        containerRef.current?.style.setProperty("--reader-pull", `${y.toString()}px`);
        containerRef.current?.style.setProperty("--reader-slide", `${x.toString()}px`);

        if (currentRef.current) {
            currentRef.current.style.transform = `translate(${x.toString()}px, ${y.toString()}px)`;
        }
    };

    const applyTransition = (draggingNow: boolean): void => {
        const transition = draggingNow ? "none" : `transform ${exitAnimationMs.toString()}ms ease-out`;
        containerRef.current?.style.setProperty(
            "--reader-reveal-duration",
            draggingNow ? "0ms" : `${exitAnimationMs.toString()}ms`
        );

        if (currentRef.current) {
            currentRef.current.style.transition = transition;
        }

        if (paneRef.current) {
            paneRef.current.style.transition = transition;
        }
    };

    // Counter-shifts the neighbor pane content so the target article shows from its stored offset while the window stays put.
    const applyPaneScroll = (direction: NeighborDirection): void => {
        const shift = paneContentOffset(window.scrollY, callbacks.current.getNeighborOffset(direction));

        containerRef.current?.style.setProperty("--reader-scroll", `${shift.toString()}px`);
    };

    const reset = (): void => {
        if (pendingTimer.current !== null) {
            window.clearTimeout(pendingTimer.current);
        }

        pendingTimer.current = null;
        gesture.current = null;
        phase.current = "idle";
        applyTransition(true);
        applyOffset(restingOffsetPx, restingOffsetPx);
        containerRef.current?.style.setProperty("--reader-scroll", "0px");
        setPaneDirection(null);
        setPullingDown(false);
    };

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

        if (!container) return;

        const onTouchStart = (event: TouchEvent): void => {
            const armed =
                phase.current === "idle" &&
                event.touches.length === singleTouch &&
                // Swipes over scrollable content (a code block) scroll it natively instead, giving up
                // the pull-to-close gesture from inside such content.
                !insideHorizontalScroller(event.target, container) &&
                document.documentElement.dataset["zoomed"] !== zoomedPage;

            if (!armed) {
                if (gesture.current) {
                    gesture.current = null;
                    returnToRest();
                }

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

        // oxlint-disable-next-line max-statements -- One pointer stream drives the whole gesture; the branches are the state machine.
        const onTouchMove = (event: TouchEvent): void => {
            const { current } = gesture;

            if (!current) return;

            const touch = touchByIdentifier(event, current.identifier);

            if (!touch) return;

            const deltaX = touch.clientX - current.startX;
            const deltaY = touch.clientY - current.startY;
            const atScrollTop = window.scrollY <= restingOffsetPx;

            if (event.cancelable && shouldClaimNativePull(deltaX, deltaY, atScrollTop)) {
                event.preventDefault();
            }

            if (current.axis === null) {
                const axis = resolveAxis(deltaX, deltaY, atScrollTop);

                if (!axis) return;

                current.axis = axis;
                suppressClick.current = true;
                applyTransition(true);

                if (axis === "vertical") {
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

            applyPaneScroll(direction);
            setPaneDirection(direction);
            applyOffset(hasNeighbor ? deltaX : deltaX * edgeResistance, restingOffsetPx);
        };

        // oxlint-disable-next-line max-statements -- Release routes through every commit target; the branches are the state machine.
        const settle = (event: TouchEvent, cancelled: boolean): void => {
            const { current } = gesture;

            if (!current) return;

            const touch = touchByIdentifier(event, current.identifier);

            if (!touch) return;

            gesture.current = null;

            if (current.axis === null) return;

            if (cancelled) {
                returnToRest();

                return;
            }

            const { offsetWidth: width } = container;
            const { x: offsetX, y: offsetY } = offset.current;
            const action = resolveRelease({ axis: current.axis, height: window.innerHeight, offsetX, offsetY, width });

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

        const onTouchDone = (event: TouchEvent): void => {
            settle(event, event.type === "touchcancel");
        };

        const onClickCapture = (event: MouseEvent): void => {
            if (!suppressClick.current) return;

            event.preventDefault();
            event.stopPropagation();
            suppressClick.current = false;
        };

        const controller = new AbortController();
        const { signal } = controller;
        container.addEventListener("touchstart", onTouchStart, { passive: true, signal });
        container.addEventListener("touchmove", onTouchMove, { passive: false, signal });
        container.addEventListener("touchend", onTouchDone, { passive: true, signal });
        container.addEventListener("touchcancel", onTouchDone, { passive: true, signal });
        container.addEventListener("click", onClickCapture, { capture: true, signal });

        return (): void => {
            controller.abort();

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
