import { ActionDrawer } from "./ActionDrawer";
import type { Bookmark } from "../lib/bookmark";
import type { ReactNode } from "react";
import { getBookmarkCardActions } from "./bookmarkCardActions";
import { useBookmarkActions } from "../hooks/useBookmarkActions";

interface BookmarkItemDrawerProps {
    archived: boolean;
    bookmark: Bookmark;
    onEdit: () => void;
    onOpenChange: (open: boolean) => void;
    open: boolean;
    readerMode: boolean;
}

const BookmarkItemDrawer = ({
    archived,
    bookmark,
    onEdit,
    onOpenChange,
    open,
    readerMode
}: BookmarkItemDrawerProps): ReactNode => {
    const { requestAction } = useBookmarkActions();

    return (
        <ActionDrawer
            actions={getBookmarkCardActions({
                archived,
                bookmark,
                onAction: requestAction,
                onEdit,
                readerMode
            })}
            onOpenChange={onOpenChange}
            open={open}
            title={bookmark.title}
        />
    );
};

export { BookmarkItemDrawer };
