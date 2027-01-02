import type { Bookmark } from "../lib/bookmark";
import { EditBookmarkDialog } from "./EditBookmarkDialog";
import type { ReactNode } from "react";
import type { ReaderSwipeTarget } from "../lib/swipeActions";
import { swipeRevealStyles } from "./swipeRevealStyles";

interface ReaderPullUpProps {
    editingBookmark: Bookmark | null;
    finishEditing: () => void;
    pullingUp: boolean;
    pullUpArmed: boolean;
    target: ReaderSwipeTarget;
}

const ReaderPullUp = ({
    editingBookmark,
    finishEditing,
    pullingUp,
    pullUpArmed,
    target
}: ReaderPullUpProps): ReactNode => {
    const revealStyle = swipeRevealStyles[target];
    const RevealIcon = revealStyle.icon;

    return (
        <>
            {pullingUp && (
                <div
                    aria-hidden="true"
                    className={`fixed inset-x-0 bottom-0 flex h-(--reader-pull-up,0px) items-center justify-center transition-[height] duration-(--reader-reveal-duration) ease-out ${revealStyle.backgroundClass}`}
                    inert
                >
                    <span
                        className="grid place-items-center text-white transition-[opacity,scale] duration-200 ease-out data-[hidden=true]:scale-25 data-[hidden=true]:opacity-0"
                        data-hidden={!pullUpArmed}
                    >
                        <RevealIcon aria-hidden="true" className="size-7" />
                    </span>
                </div>
            )}

            {editingBookmark && (
                <EditBookmarkDialog
                    bookmark={editingBookmark}
                    onOpenChange={(open) => {
                        if (!open) {
                            finishEditing();
                        }
                    }}
                    open
                />
            )}
        </>
    );
};

export { ReaderPullUp };
