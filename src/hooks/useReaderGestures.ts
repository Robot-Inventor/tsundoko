import type {
    ActiveGesture,
    GesturePhase,
    NeighborDirection,
    ReaderGestureOptions,
    ReaderGestureState
} from "../lib/readerGestures";
import { exitAnimationMs, restingOffsetPx } from "../lib/swipe";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { attachReaderTouch } from "./readerTouch";

interface ReaderAnimationRefs {
    callbacks: React.RefObject<ReaderGestureOptions>;
    containerRef: React.RefObject<HTMLDivElement | null>;
    currentRef: React.RefObject<HTMLDivElement | null>;
    gestureRef: React.RefObject<ActiveGesture | null>;
    offsetRef: React.RefObject<{ x: number; y: number }>;
    paneRef: React.RefObject<HTMLDivElement | null>;
    pendingTimerRef: React.RefObject<number | null>;
    phaseRef: React.RefObject<GesturePhase>;
    setPaneDirection: (value: NeighborDirection | null) => void;
    setPullingDown: (value: boolean) => void;
}

interface ReaderGestureAnimation {
    applyOffset: (x: number, y: number) => void;
    applyPaneScroll: (direction: NeighborDirection) => void;
    applyTransition: (dragging: boolean) => void;
    clearPendingTimer: () => void;
    commit: (x: number, y: number, go: () => void) => void;
    reset: () => void;
    returnToRest: () => void;
}

const useReaderGestureStyles = ({
    callbacks,
    containerRef,
    currentRef,
    offsetRef,
    paneRef
}: Pick<ReaderAnimationRefs, "callbacks" | "containerRef" | "currentRef" | "offsetRef" | "paneRef">): Pick<
    ReaderGestureAnimation,
    "applyOffset" | "applyPaneScroll" | "applyTransition"
> => {
    const applyOffset = useCallback(
        (x: number, y: number): void => {
            offsetRef.current = {
                x,
                y
            };

            containerRef.current?.style.setProperty("--reader-pull", `${y.toString()}px`);
            containerRef.current?.style.setProperty("--reader-slide", `${x.toString()}px`);

            if (currentRef.current) {
                currentRef.current.style.transform = `translate(${x.toString()}px, ${y.toString()}px)`;
            }
        },
        [containerRef, currentRef, offsetRef]
    );

    const applyTransition = useCallback(
        (draggingNow: boolean): void => {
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
        },
        [containerRef, currentRef, paneRef]
    );

    // Counter-shifts the neighbor pane content so the target article shows from its stored offsetRef while the window stays put.
    const applyPaneScroll = useCallback(
        (direction: NeighborDirection): void => {
            const shift = window.scrollY - callbacks.current.getNeighborOffset(direction);

            containerRef.current?.style.setProperty("--reader-scroll", `${shift.toString()}px`);
        },
        [callbacks, containerRef]
    );

    return {
        applyOffset,
        applyPaneScroll,
        applyTransition
    };
};

const useReaderGestureAnimation = ({
    callbacks,
    containerRef,
    currentRef,
    gestureRef,
    offsetRef,
    paneRef,
    pendingTimerRef,
    phaseRef,
    setPaneDirection,
    setPullingDown
}: ReaderAnimationRefs): ReaderGestureAnimation => {
    const { applyOffset, applyPaneScroll, applyTransition } = useReaderGestureStyles({
        callbacks,
        containerRef,
        currentRef,
        offsetRef,
        paneRef
    });

    return useMemo(() => {
        const clearPendingTimer = (): void => {
            if (pendingTimerRef.current !== null) {
                window.clearTimeout(pendingTimerRef.current);
            }

            pendingTimerRef.current = null;
        };

        const reset = (): void => {
            clearPendingTimer();
            gestureRef.current = null;
            phaseRef.current = "idle";
            applyTransition(true);
            applyOffset(restingOffsetPx, restingOffsetPx);
            containerRef.current?.style.setProperty("--reader-scroll", "0px");
            setPaneDirection(null);
            setPullingDown(false);
        };

        const returnToRest = (): void => {
            phaseRef.current = "returning";
            applyTransition(false);
            applyOffset(restingOffsetPx, restingOffsetPx);
            pendingTimerRef.current = window.setTimeout(() => {
                phaseRef.current = "idle";
                setPaneDirection(null);
                setPullingDown(false);
            }, exitAnimationMs);
        };

        const commit = (x: number, y: number, go: () => void): void => {
            phaseRef.current = "committing";
            applyTransition(false);
            applyOffset(x, y);
            pendingTimerRef.current = window.setTimeout(go, exitAnimationMs);
        };

        return {
            applyOffset,
            applyPaneScroll,
            applyTransition,
            clearPendingTimer,
            commit,
            reset,
            returnToRest
        };
    }, [
        applyOffset,
        applyPaneScroll,
        applyTransition,
        containerRef,
        gestureRef,
        pendingTimerRef,
        phaseRef,
        setPaneDirection,
        setPullingDown
    ]);
};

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

    const { applyOffset, applyPaneScroll, applyTransition, clearPendingTimer, commit, reset, returnToRest } =
        useReaderGestureAnimation({
            callbacks,
            containerRef,
            currentRef,
            gestureRef: gesture,
            offsetRef: offset,
            paneRef,
            pendingTimerRef: pendingTimer,
            phaseRef: phase,
            setPaneDirection,
            setPullingDown
        });

    useEffect(() => {
        const container = containerRef.current;

        if (!container) return;

        const controller = attachReaderTouch({
            applyOffset,
            applyPaneScroll,
            applyTransition,
            callbacks,
            commit,
            container,
            gesture,
            offset,
            paneRef,
            phase,
            reset,
            returnToRest,
            setPaneDirection,
            setPullingDown,
            suppressClick
        });

        return (): void => {
            controller.abort();

            clearPendingTimer();
        };
    }, [applyOffset, applyPaneScroll, applyTransition, clearPendingTimer, commit, reset, returnToRest]);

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
