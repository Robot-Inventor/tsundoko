import type {
    ActiveGesture,
    GesturePhase,
    NeighborDirection,
    ReaderGestureOptions,
    ReaderGestureState
} from "../lib/readerGestures";
import { useEffect, useRef, useState } from "react";
import { attachReaderTouch } from "./readerTouch";
import { restingOffsetPx } from "../lib/swipe";
import { useReaderGestureAnimation } from "./readerGestureAnimation";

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
