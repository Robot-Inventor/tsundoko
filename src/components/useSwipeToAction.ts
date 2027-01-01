import { type SwipeActions, type SwipeTarget, resolveSwipeAction } from "../lib/swipeActions";
import { collapseAnimationMs, exitAnimationMs, restingOffsetPx } from "../lib/swipe";
import { swipeThresholdRatio, useSwipePointer } from "./useSwipePointer";
import { useRef, useState } from "react";
import type { Bookmark } from "../lib/bookmark";
import { useBookmarkActions } from "../hooks/useBookmarkActions";

interface SwipeGesture {
    action: SwipeTarget | null;
    anchor: "left" | "right";
    collapsing: boolean;
    dragging: boolean;
    iconVisible: boolean;
    offsetPx: number;
    removing: boolean;
    restoring: boolean;
    onContentClickCapture: (event: React.MouseEvent<HTMLDivElement>) => void;
    onPointerCancel: (event: React.PointerEvent<HTMLDivElement>) => void;
    onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
    onPointerEnd: (event: React.PointerEvent<HTMLDivElement>) => void;
    onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => void;
}

const useSwipeToAction = (
    archived: boolean,
    bookmark: Bookmark,
    { left, onEdit, onLongPress, right }: SwipeActions & { onEdit: () => void; onLongPress: () => void }
): SwipeGesture => {
    const { requestAction, restoringBookmarkId } = useBookmarkActions();
    const [offsetPx, setOffsetPx] = useState(restingOffsetPx);
    const [dragging, setDragging] = useState(false);
    const [iconVisible, setIconVisible] = useState(false);
    const [removing, setRemoving] = useState(false);
    const [exitAction, setExitAction] = useState<SwipeTarget | null>(null);
    const [returnAction, setReturnAction] = useState<SwipeTarget | null>(null);
    const returnTimer = useRef<number | null>(null);
    const [dragSide, setDragSide] = useState<"left" | "right">("right");

    const resetToResting = (action: SwipeTarget | null): void => {
        if (returnTimer.current !== null) {
            clearTimeout(returnTimer.current);
            returnTimer.current = null;
        }

        setIconVisible(false);
        setRemoving(false);
        setReturnAction(action);
        setOffsetPx(restingOffsetPx);
        returnTimer.current = window.setTimeout(() => {
            returnTimer.current = null;
            setReturnAction(null);
        }, exitAnimationMs);
    };

    const { onContentClickCapture, onPointerDown, onPointerMove, releaseGesture } = useSwipePointer({
        exitAction,
        onLongPress,
        setDragSide,
        setDragging,
        setIconVisible,
        setOffsetPx,
        setReturnAction
    });

    const handlePointerEnd = (event: React.PointerEvent<HTMLDivElement>): void => {
        if (!releaseGesture()) return;

        const { offsetWidth: width } = event.currentTarget;
        const pendingAction = resolveSwipeAction(offsetPx, archived, { left, right });

        if (Math.abs(offsetPx) < width * swipeThresholdRatio) {
            resetToResting(pendingAction);

            return;
        }

        const action = pendingAction ?? "delete";

        if (action === "edit") {
            resetToResting(action);
            onEdit();

            return;
        }

        setExitAction(action);
        setOffsetPx(offsetPx < restingOffsetPx ? -width : width);
        window.setTimeout(() => {
            setRemoving(true);
            window.setTimeout(() => {
                requestAction(action, bookmark);
                resetToResting(action);
            }, collapseAnimationMs);
        }, exitAnimationMs);
    };

    return {
        action: exitAction ?? returnAction ?? resolveSwipeAction(offsetPx, archived, { left, right }),
        anchor: dragSide,
        collapsing: returnAction !== null,
        dragging,
        iconVisible,
        offsetPx,
        onContentClickCapture,
        onPointerCancel: (): void => {
            if (releaseGesture()) {
                resetToResting(resolveSwipeAction(offsetPx, archived, { left, right }));
            }
        },
        onPointerDown,
        onPointerEnd: handlePointerEnd,
        onPointerMove,
        removing,
        restoring: restoringBookmarkId === bookmark.id
    };
};

export { useSwipeToAction };
