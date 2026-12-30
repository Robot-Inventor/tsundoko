import { ActionDrawer } from "./ActionDrawer";
import type { Bookmark } from "../lib/bookmark";
import type { ReactNode } from "react";
import { getBookmarkCardActions } from "./bookmarkCardActions";
import { useBookmarkActions } from "../hooks/useBookmarkActions";
import { useTranslation } from "react-i18next";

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
    const { t: translate } = useTranslation();

    return (
        <ActionDrawer
            actions={getBookmarkCardActions({
                archived,
                bookmark,
                onAction: requestAction,
                onEdit,
                readerMode,
                translate
            })}
            onOpenChange={onOpenChange}
            open={open}
            title={bookmark.title}
        />
    );
};

export { BookmarkItemDrawer };
