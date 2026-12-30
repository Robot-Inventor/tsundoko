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
import { notifyError, notifySuccess } from "../lib/client";
import type { Bookmark } from "../lib/bookmark";
import type { BookmarkActionKind } from "../lib/bookmarkClient";
import type { TFunction } from "i18next";

interface BookmarkCardActionsInput {
    archived: boolean;
    bookmark: Bookmark;
    onAction: (kind: BookmarkActionKind, bookmark: Bookmark) => void;
    onEdit: () => void;
    readerMode: boolean;
    translate: TFunction;
}

interface BookmarkCardAction {
    deferUntilClosed?: boolean;
    icon: LucideIcon;
    label: string;
    onSelect: () => void;
    variant?: "default" | "destructive";
}

const copyBookmarkLink = async (bookmark: Bookmark, translate: TFunction): Promise<void> => {
    try {
        await navigator.clipboard.writeText(bookmark.url);
        notifySuccess(translate("bookmark.linkCopied"));
    } catch {
        notifyError(translate("bookmark.linkCopyFailed"));
    }
};

const shareBookmark = async (bookmark: Bookmark, translate: TFunction): Promise<void> => {
    try {
        await navigator.share({
            text: bookmark.title,
            title: bookmark.title,
            url: bookmark.url
        });
    } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;

        notifyError(translate("bookmark.shareFailed"));
    }
};

const getBookmarkCardActions = ({
    archived,
    bookmark,
    onAction,
    onEdit,
    readerMode,
    translate
}: BookmarkCardActionsInput): BookmarkCardAction[] => {
    const actions: BookmarkCardAction[] = [];

    if (readerMode) {
        actions.push({
            icon: ExternalLinkIcon,
            label: translate("bookmark.actionOpenOriginal"),
            onSelect: (): void => {
                window.open(bookmark.url, "_blank", "noopener,noreferrer");
            }
        });
    }

    actions.push({
        icon: LinkIcon,
        label: translate("bookmark.actionCopyLink"),
        onSelect: (): void => {
            void copyBookmarkLink(bookmark, translate);
        }
    });

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        actions.push({
            icon: ShareIcon,
            label: translate("bookmark.actionShare"),
            onSelect: (): void => {
                void shareBookmark(bookmark, translate);
            }
        });
    }

    actions.push(
        {
            deferUntilClosed: true,
            icon: PencilIcon,
            label: translate("bookmark.actionEdit"),
            onSelect: onEdit
        },
        {
            icon: archived ? ArchiveRestoreIcon : ArchiveIcon,
            label: archived ? translate("bookmark.actionUnarchive") : translate("bookmark.actionArchive"),
            onSelect: (): void => {
                onAction(archived ? "unarchive" : "archive", bookmark);
            }
        },
        {
            icon: Trash2Icon,
            label: translate("bookmark.actionDelete"),
            onSelect: (): void => {
                onAction("delete", bookmark);
            },
            variant: "destructive"
        }
    );

    return actions;
};

export { getBookmarkCardActions };
