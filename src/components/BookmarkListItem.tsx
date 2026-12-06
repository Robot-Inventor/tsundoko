import { type ReactNode, useRef, useState } from "react";
import { type SwipeActions, type SwipeTarget, defaultSwipeActions, resolveSwipeAction } from "../lib/swipeActions";
import { exitAnimationMs, restingOffsetPx, touchPointerType } from "../lib/swipe";
import type { Bookmark } from "../lib/bookmark";
import { BookmarkCard } from "./BookmarkCard";
import { BookmarkItemDrawer } from "./BookmarkItemDrawer";
import { EditBookmarkDialog } from "./EditBookmarkDialog";
import { SwipeReveal } from "./SwipeReveal";
import { useAccountContext } from "../hooks/useAccount";
import { useBookmarkActions } from "../hooks/useBookmarkActions";

const swipeThresholdRatio = 0.3;
const dragActivationPx = 8;
const longPressDurationMs = 500;

const clampOffset = (offset: number, width: number): number => Math.min(Math.max(offset, -width), width);

interface SwipeConfig extends SwipeActions {
    onEdit: () => void;
    onLongPress: () => void;
}

interface SwipeGesture {
    action: SwipeTarget | null;
    anchor: "left" | "right";
    collapsing: boolean;
    dragging: boolean;
    iconVisible: boolean;
    offsetPx: number;
    onContentClickCapture: (event: React.MouseEvent<HTMLDivElement>) => void;
    onPointerCancel: (event: React.PointerEvent<HTMLDivElement>) => void;
    onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
    onPointerEnd: (event: React.PointerEvent<HTMLDivElement>) => void;
    onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => void;
}

// oxlint-disable-next-line max-lines-per-function -- Swipe and long press share one gesture state machine on the same pointer stream.
const useSwipeToAction = (
    archived: boolean,
    bookmark: Bookmark,
    { left, onEdit, onLongPress, right }: SwipeConfig
): SwipeGesture => {
    const { requestAction } = useBookmarkActions();
    const [offsetPx, setOffsetPx] = useState(restingOffsetPx);
    const [dragging, setDragging] = useState(false);
    const [iconVisible, setIconVisible] = useState(false);
    const [exitAction, setExitAction] = useState<SwipeTarget | null>(null);
    const [returnAction, setReturnAction] = useState<SwipeTarget | null>(null);
    const gesture = useRef<{
        longPressTimer: number | null;
        moved: boolean;
        pointerId: number;
        startX: number;
    } | null>(null);

    const returnTimer = useRef<number | null>(null);

    const suppressClick = useRef(false);

    const [dragSide, setDragSide] = useState<"left" | "right">("right");

    const onContentClickCapture = (event: React.MouseEvent<HTMLDivElement>): void => {
        if (!suppressClick.current) return;

        event.preventDefault();
        event.stopPropagation();
        suppressClick.current = false;
    };

    const resetToResting = (action: SwipeTarget | null): void => {
        if (returnTimer.current !== null) {
            clearTimeout(returnTimer.current);
            returnTimer.current = null;
        }

        setIconVisible(false);
        setReturnAction(action);
        setOffsetPx(restingOffsetPx);
        returnTimer.current = window.setTimeout(() => {
            returnTimer.current = null;
            setReturnAction(null);
        }, exitAnimationMs);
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
        setIconVisible(Math.abs(rawOffset) >= width * swipeThresholdRatio);
    };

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
            requestAction(action, bookmark);
            resetToResting(action);
        }, exitAnimationMs);
    };

    const handlePointerCancel = (): void => {
        if (releaseGesture()) {
            resetToResting(resolveSwipeAction(offsetPx, archived, { left, right }));
        }
    };

    return {
        action: exitAction ?? returnAction ?? resolveSwipeAction(offsetPx, archived, { left, right }),
        anchor: dragSide,
        collapsing: returnAction !== null,
        dragging,
        iconVisible,
        offsetPx,
        onContentClickCapture,
        onPointerCancel: handlePointerCancel,
        onPointerDown: handlePointerDown,
        onPointerEnd: handlePointerEnd,
        onPointerMove: handlePointerMove
    };
};

interface BookmarkListItemProps {
    archived: boolean;
    bookmark: Bookmark;
    eager: boolean;
    showPublishedDate: boolean;
    showReadingTime: boolean;
}

const BookmarkListItem = ({
    archived,
    bookmark,
    eager,
    showPublishedDate,
    showReadingTime
}: BookmarkListItemProps): ReactNode => {
    const { account } = useAccountContext();
    const readerMode = account?.readerMode ?? false;
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const openEditor = (): void => {
        setEditOpen(true);
    };

    const swipe = useSwipeToAction(archived, bookmark, {
        left: account?.swipeActionLeft ?? defaultSwipeActions.left,
        onEdit: openEditor,
        onLongPress: () => {
            setDrawerOpen(true);
        },
        right: account?.swipeActionRight ?? defaultSwipeActions.right
    });

    const contentStyle = {
        transform: `translateX(${swipe.offsetPx.toString()}px)`,
        transition: swipe.dragging ? "none" : `transform ${exitAnimationMs.toString()}ms ease-out`
    } as const;

    return (
        <li className="relative min-w-0 overflow-clip">
            <SwipeReveal
                action={swipe.action}
                anchor={swipe.anchor}
                collapsing={swipe.collapsing}
                dragging={swipe.dragging}
                iconVisible={swipe.iconVisible}
                offsetPx={swipe.offsetPx}
            />

            {/* pan-y keeps vertical scrolling with the browser; horizontal pans reach the handlers.
                Native long-press UI must not steal the gesture from the drawer, while desktop
                right-click keeps the browser's own context menu. */}
            {/* The wrapper is not interactive; this only cancels the stretched link's click after a swipe. */}
            {/* oxlint-disable-next-line react-doctor/click-events-have-key-events */}
            <div
                className="relative h-full touch-pan-y select-none [-webkit-touch-callout:none] max-sm:px-4 max-sm:py-3"
                onClickCapture={swipe.onContentClickCapture}
                onContextMenu={(event) => {
                    if (window.matchMedia("(hover: none)").matches) {
                        event.preventDefault();
                    }
                }}
                onPointerCancel={swipe.onPointerCancel}
                onPointerDown={swipe.onPointerDown}
                onPointerMove={swipe.onPointerMove}
                onPointerUp={swipe.onPointerEnd}
                style={contentStyle}
            >
                <BookmarkCard
                    archived={archived}
                    bookmark={bookmark}
                    eager={eager}
                    onEdit={openEditor}
                    readerMode={readerMode}
                    showPublishedDate={showPublishedDate}
                    showReadingTime={showReadingTime}
                />
            </div>

            <BookmarkItemDrawer
                archived={archived}
                bookmark={bookmark}
                onEdit={openEditor}
                onOpenChange={setDrawerOpen}
                open={drawerOpen}
                readerMode={readerMode}
            />

            <EditBookmarkDialog bookmark={bookmark} onOpenChange={setEditOpen} open={editOpen} />
        </li>
    );
};

export { BookmarkListItem };
