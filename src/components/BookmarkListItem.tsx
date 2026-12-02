import { type ReactNode, useRef, useState } from "react";
import { exitAnimationMs, restingOffsetPx, touchPointerType } from "../lib/swipe";
import type { Bookmark } from "../lib/bookmark";
import type { BookmarkActionKind } from "../lib/bookmarkActions";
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

const resolvePendingAction = (offsetPx: number, archived: boolean): BookmarkActionKind | null => {
    if (offsetPx === restingOffsetPx) return null;
    if (offsetPx < restingOffsetPx) return "delete";

    return archived ? "unarchive" : "archive";
};

interface SwipeGesture {
    action: BookmarkActionKind | null;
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
const useSwipeToAction = (archived: boolean, bookmark: Bookmark, onLongPress: () => void): SwipeGesture => {
    const { requestAction } = useBookmarkActions();
    const [offsetPx, setOffsetPx] = useState(restingOffsetPx);
    const [dragging, setDragging] = useState(false);
    const [iconVisible, setIconVisible] = useState(false);
    const [exitAction, setExitAction] = useState<BookmarkActionKind | null>(null);
    const [returnAction, setReturnAction] = useState<BookmarkActionKind | null>(null);
    const gesture = useRef<{
        longPressTimer: number | null;
        moved: boolean;
        pointerId: number;
        startX: number;
    } | null>(null);

    const returnTimer = useRef<number | null>(null);

    const suppressClick = useRef(false);

    const onContentClickCapture = (event: React.MouseEvent<HTMLDivElement>): void => {
        if (!suppressClick.current) return;

        event.preventDefault();
        event.stopPropagation();
        suppressClick.current = false;
    };

    const resetToResting = (action: BookmarkActionKind | null): void => {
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

        setOffsetPx(clampOffset(rawOffset, width));
        setIconVisible(Math.abs(rawOffset) >= width * swipeThresholdRatio);
    };

    const handlePointerEnd = (event: React.PointerEvent<HTMLDivElement>): void => {
        if (!releaseGesture()) return;

        const { offsetWidth: width } = event.currentTarget;
        const pendingAction = resolvePendingAction(offsetPx, archived);

        if (Math.abs(offsetPx) < width * swipeThresholdRatio) {
            resetToResting(pendingAction);

            return;
        }

        const action = pendingAction ?? "delete";
        setExitAction(action);
        setOffsetPx(action === "delete" ? -width : width);
        window.setTimeout(() => {
            requestAction(action, bookmark);
            resetToResting(action);
        }, exitAnimationMs);
    };

    const handlePointerCancel = (): void => {
        if (releaseGesture()) {
            resetToResting(resolvePendingAction(offsetPx, archived));
        }
    };

    return {
        action: exitAction ?? returnAction ?? resolvePendingAction(offsetPx, archived),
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

    const swipe = useSwipeToAction(archived, bookmark, () => {
        setDrawerOpen(true);
    });

    const contentStyle = {
        transform: `translateX(${swipe.offsetPx.toString()}px)`,
        transition: swipe.dragging ? "none" : `transform ${exitAnimationMs.toString()}ms ease-out`
    } as const;

    return (
        <li className="relative min-w-0 overflow-clip">
            <SwipeReveal
                action={swipe.action}
                collapsing={swipe.collapsing}
                dragging={swipe.dragging}
                iconVisible={swipe.iconVisible}
                offsetPx={swipe.offsetPx}
            />

            {/* pan-y keeps vertical scrolling with the browser; horizontal pans reach the handlers.
                Native long-press UI must not steal the gesture from the drawer, while desktop
                right-click keeps the browser's own context menu. */}
            {/* h-full passes the grid-stretched li height down to the Card's sm:h-full so one row's cards keep equal heights. */}
            {/* Swipe margins ride inside the transform: 16px sides, half the row gap top and bottom. */}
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
