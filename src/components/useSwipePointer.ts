import { restingOffsetPx, touchPointerType } from "../lib/swipe";
import type { SwipeTarget } from "../lib/swipeActions";
import { useRef } from "react";

const swipeThresholdRatio = 0.3;

const iconRevealRatio = 0.15;
const dragActivationPx = 8;
const longPressDurationMs = 500;

const clampOffset = (offset: number, width: number): number => Math.min(Math.max(offset, -width), width);

interface SwipePointerHandlers {
    onContentClickCapture: (event: React.MouseEvent<HTMLDivElement>) => void;
    onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
    onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => void;
    releaseGesture: () => boolean;
}

interface SwipePointerOptions {
    exitAction: SwipeTarget | null;
    onLongPress: () => void;
    setDragSide: (side: "left" | "right") => void;
    setDragging: (value: boolean) => void;
    setIconVisible: (value: boolean) => void;
    setOffsetPx: (value: number) => void;
    setReturnAction: (action: SwipeTarget | null) => void;
}

const useSwipePointer = ({
    exitAction,
    onLongPress,
    setDragSide,
    setDragging,
    setIconVisible,
    setOffsetPx,
    setReturnAction
}: SwipePointerOptions): SwipePointerHandlers => {
    const gesture = useRef<{
        longPressTimer: number | null;
        moved: boolean;
        pointerId: number;
        startX: number;
    } | null>(null);

    const suppressClick = useRef(false);

    const onContentClickCapture = (event: React.MouseEvent<HTMLDivElement>): void => {
        if (!suppressClick.current) return;

        event.preventDefault();
        event.stopPropagation();
        suppressClick.current = false;
    };

    const releaseGesture = (): boolean => {
        const { current } = gesture;
        const wasDragging = current?.moved === true;

        if (current && current.longPressTimer !== null) {
            clearTimeout(current.longPressTimer);
        }

        gesture.current = null;
        setDragging(false);

        return wasDragging;
    };

    const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>): void => {
        if (event.pointerType !== touchPointerType || exitAction) return;

        const { clientX, pointerId } = event;
        setReturnAction(null);
        suppressClick.current = false;
        gesture.current = {
            longPressTimer: window.setTimeout(() => {
                suppressClick.current = true;
                gesture.current = null;
                onLongPress();
            }, longPressDurationMs),
            moved: false,
            pointerId,
            startX: clientX
        };
    };

    const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>): void => {
        const { current } = gesture;
        const { clientX, currentTarget, pointerId } = event;

        if (!current || pointerId !== current.pointerId) return;

        const rawOffset = clientX - current.startX;

        if (!current.moved) {
            if (Math.abs(rawOffset) <= dragActivationPx) return;

            if (current.longPressTimer !== null) {
                clearTimeout(current.longPressTimer);
            }

            current.moved = true;
            setDragging(true);
            currentTarget.setPointerCapture(pointerId);
        }

        suppressClick.current = true;
        const { offsetWidth: width } = currentTarget;

        // The anchor is the side the gap opens on: a leftward drag exposes the row's right edge.
        setDragSide(rawOffset < restingOffsetPx ? "right" : "left");
        setOffsetPx(clampOffset(rawOffset, width));
        setIconVisible(Math.abs(rawOffset) >= width * iconRevealRatio);
    };

    return {
        onContentClickCapture,
        onPointerDown: handlePointerDown,
        onPointerMove: handlePointerMove,
        releaseGesture
    };
};

export { swipeThresholdRatio, useSwipePointer };
