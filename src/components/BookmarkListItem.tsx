import { type ReactNode, useState } from "react";
import { collapseAnimationMs, exitAnimationMs } from "../lib/swipe";
import type { Bookmark } from "../lib/bookmark";
import { BookmarkCard } from "./BookmarkCard";
import { BookmarkItemDrawer } from "./BookmarkItemDrawer";
import { EditBookmarkDialog } from "./EditBookmarkDialog";
import { SwipeReveal } from "./SwipeReveal";
import { defaultSwipeActions } from "../lib/swipeActions";
import { useAccountContext } from "../hooks/useAccount";
import { useSwipeToAction } from "./useSwipeToAction";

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

    return (
        <li className="relative min-w-0">
            <div
                className={`grid h-full grid-cols-1 grid-rows-[1fr] pb-4 data-[removing=true]:grid-rows-[0fr] data-[removing=true]:pb-0 max-sm:pb-0 ${swipe.restoring ? "starting:grid-rows-[0fr] starting:pb-0" : ""}`}
                data-removing={swipe.removing}
                style={{
                    transition: `grid-template-rows ${collapseAnimationMs.toString()}ms ease-out, padding-bottom ${collapseAnimationMs.toString()}ms ease-out`
                }}
            >
                <div
                    className={`relative min-h-0 min-w-0 overflow-clip ${swipe.restoring ? "starting:opacity-0" : ""}`}
                    style={{
                        transition: `opacity ${collapseAnimationMs.toString()}ms ease-out`
                    }}
                >
                    <SwipeReveal
                        action={swipe.action}
                        anchor={swipe.anchor}
                        collapsing={swipe.collapsing}
                        dragging={swipe.dragging}
                        iconVisible={swipe.iconVisible}
                        offsetPx={swipe.offsetPx}
                        removing={swipe.removing}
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
                        style={{
                            transform: `translateX(${swipe.offsetPx.toString()}px)`,
                            transition: swipe.dragging ? "none" : `transform ${exitAnimationMs.toString()}ms ease-out`
                        }}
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
                </div>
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
