import { restingOffsetPx, touchPointerType } from "../lib/swipe";
import type { SwipeTarget } from "../lib/swipeActions";
import { useRef } from "react";

const swipeThresholdRatio = 0.3;

const iconRevealRatio = 0.15;
const dragActivationPx = 8;
const longPressDurationMs = 500;

interface SwipeGesture {
    longPressTimer: number | null;
    moved: boolean;
    pointerId: number;
    startX: number;
    startY: number;
}

const clearLongPress = (gesture: SwipeGesture): void => {
    if (gesture.longPressTimer !== null) {
        clearTimeout(gesture.longPressTimer);
    }
};

const isVerticalDrag = (gesture: SwipeGesture, clientX: number, clientY: number): boolean => {
    const vertical = Math.abs(clientY - gesture.startY);

    return vertical > dragActivationPx && vertical > Math.abs(clientX - gesture.startX);
};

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
    const gesture = useRef<SwipeGesture | null>(null);

    const suppressClick = useRef(false);

    const onContentClickCapture = (event: React.MouseEvent<HTMLDivElement>): void => {
        if (!suppressClick.current) return;

        event.preventDefault();
        event.stopPropagation();
        suppressClick.current = false;
    };

    const releaseGesture = (): boolean => {
        const { current } = gesture;

        if (current) {
            clearLongPress(current);
        }

        gesture.current = null;
        setDragging(false);

        return current?.moved === true;
    };

    const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>): void => {
        if (event.pointerType !== touchPointerType || exitAction) return;

        const { clientX, clientY, pointerId } = event;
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
            startX: clientX,
            startY: clientY
        };
    };

    const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>): void => {
        const { current } = gesture;
        const { clientX, clientY, currentTarget, pointerId } = event;

        if (!current || pointerId !== current.pointerId) return;

        const rawOffset = clientX - current.startX;

        if (!current.moved) {
            if (isVerticalDrag(current, clientX, clientY)) {
                clearLongPress(current);
                gesture.current = null;

                return;
            }

            if (Math.abs(rawOffset) <= dragActivationPx) return;

            clearLongPress(current);
            current.moved = true;
            setDragging(true);
            currentTarget.setPointerCapture(pointerId);
        }

        suppressClick.current = true;
        const { offsetWidth: width } = currentTarget;

        // The anchor is the side the gap opens on: a leftward drag exposes the row's right edge.
        setDragSide(rawOffset < restingOffsetPx ? "right" : "left");
        setOffsetPx(Math.min(Math.max(rawOffset, -width), width));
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
