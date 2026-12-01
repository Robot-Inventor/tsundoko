import {
    ArchiveIcon,
    ArchiveRestoreIcon,
    ExternalLinkIcon,
    LinkIcon,
    type LucideIcon,
    PencilIcon,
    ShareIcon,
    Trash2Icon
} from "lucide-react";
import { notifyError, notifySuccess } from "../lib/appToast";
import type { Bookmark } from "../lib/bookmark";
import type { BookmarkActionKind } from "../lib/bookmarkActions";
import { i18n } from "../lib/i18n";

interface BookmarkCardActionsInput {
    archived: boolean;
    bookmark: Bookmark;
    onAction: (kind: BookmarkActionKind, bookmark: Bookmark) => void;
    onEdit: () => void;
    readerMode: boolean;
}

interface BookmarkCardAction {
    deferUntilClosed?: boolean;
    icon: LucideIcon;
    label: string;
    onSelect: () => void;
    variant?: "default" | "destructive";
}

const copyBookmarkLink = async (bookmark: Bookmark): Promise<void> => {
    try {
        await navigator.clipboard.writeText(bookmark.url);
        notifySuccess(i18n.t("bookmark.linkCopied"));
    } catch {
        notifyError(i18n.t("bookmark.linkCopyFailed"));
    }
};

const shareBookmark = async (bookmark: Bookmark): Promise<void> => {
    try {
        await navigator.share({
            text: bookmark.title,
            title: bookmark.title,
            url: bookmark.url
        });
    } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
            return;
        }

        notifyError(i18n.t("bookmark.shareFailed"));
    }
};

const getBookmarkCardActions = ({
    archived,
    bookmark,
    onAction,
    onEdit,
    readerMode
}: BookmarkCardActionsInput): BookmarkCardAction[] => {
    const actions: BookmarkCardAction[] = [];

    if (readerMode) {
        actions.push({
            icon: ExternalLinkIcon,
            label: i18n.t("bookmark.actionOpenOriginal"),
            onSelect: (): void => {
                window.open(bookmark.url, "_blank", "noopener,noreferrer");
            }
        });
    }

    actions.push({
        icon: LinkIcon,
        label: i18n.t("bookmark.actionCopyLink"),
        onSelect: (): void => {
            void copyBookmarkLink(bookmark);
        }
    });

    if (typeof navigator.share === "function") {
        actions.push({
            icon: ShareIcon,
            label: i18n.t("bookmark.actionShare"),
            onSelect: (): void => {
                void shareBookmark(bookmark);
            }
        });
    }

    actions.push(
        {
            deferUntilClosed: true,
            icon: PencilIcon,
            label: i18n.t("bookmark.actionEdit"),
            onSelect: onEdit
        },
        {
            icon: archived ? ArchiveRestoreIcon : ArchiveIcon,
            label: archived ? i18n.t("bookmark.actionUnarchive") : i18n.t("bookmark.actionArchive"),
            onSelect: (): void => {
                onAction(archived ? "unarchive" : "archive", bookmark);
            }
        },
        {
            icon: Trash2Icon,
            label: i18n.t("bookmark.actionDelete"),
            onSelect: (): void => {
                onAction("delete", bookmark);
            },
            variant: "destructive"
        }
    );

    return actions;
};

export { getBookmarkCardActions };
