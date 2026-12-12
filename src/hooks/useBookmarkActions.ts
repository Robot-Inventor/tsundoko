import { type BookmarkActionKind, type PendingBookmarkAction, captureBookmarkLists } from "../lib/bookmarkActions";
import { appToastManager, toastTimeoutMs } from "../lib/appToast";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from "react";
import type { Bookmark } from "../lib/bookmark";
import { i18n } from "../lib/i18n";
import { queryKeys } from "../lib/queryKeys";
import { useBookmarkActionCache } from "./useBookmarkActionCache";
import { useQueryClient } from "@tanstack/react-query";

const actionToastId = "bookmark-action";
const actionToasts = {
    archive: "bookmark.toastArchive",
    delete: "bookmark.toastDelete",
    unarchive: "bookmark.toastUnarchive"
} as const satisfies Record<BookmarkActionKind, string>;

interface BookmarkActionsValue {
    refreshPendingBookmark: (bookmark: Bookmark) => void;
    requestAction: (kind: BookmarkActionKind, bookmark: Bookmark) => void;
}

const BookmarkActionsContext = createContext<BookmarkActionsValue | null>(null);

const useBookmarkActionsState = (): BookmarkActionsValue => {
    const queryClient = useQueryClient();
    const { baseSnapshotRef, mutate, pending, rebuild, refreshPendingBookmark } = useBookmarkActionCache(queryClient);
    const toastOwner = useRef<PendingBookmarkAction | null>(null);

    const closeToast = useCallback((action: PendingBookmarkAction): void => {
        if (toastOwner.current !== action) return;

        toastOwner.current = null;
        appToastManager.close(actionToastId);
    }, []);

    const undo = useCallback(
        (action: PendingBookmarkAction): void => {
            if (toastOwner.current !== action) return;

            clearTimeout(action.timer);
            pending.current.delete(action.bookmark.id);
            rebuild();

            if (!pending.current.size) {
                baseSnapshotRef.current = null;
            }

            closeToast(action);
        },
        [baseSnapshotRef, closeToast, pending, rebuild]
    );

    const commit = useCallback(
        (action: PendingBookmarkAction): void => {
            if (!action.timer || pending.current.get(action.bookmark.id) !== action) return;

            clearTimeout(action.timer);
            delete action.timer;
            closeToast(action);
            mutate(action);
        },
        [closeToast, mutate, pending]
    );

    useEffect(() => {
        const commitPending = (): void => {
            pending.current.forEach(commit);
        };

        window.addEventListener("pagehide", commitPending);

        return (): void => {
            window.removeEventListener("pagehide", commitPending);
        };
    }, [commit, pending]);

    const requestAction = useCallback(
        (kind: BookmarkActionKind, bookmark: Bookmark): void => {
            clearTimeout(pending.current.get(bookmark.id)?.timer);

            if (!pending.current.size) {
                void queryClient.cancelQueries({ queryKey: queryKeys.bookmarkLists });
                baseSnapshotRef.current = captureBookmarkLists(queryClient);
            }

            const action: PendingBookmarkAction = {
                bookmark,
                kind,
                timer: window.setTimeout(() => {
                    commit(action);
                }, toastTimeoutMs)
            };

            pending.current.set(bookmark.id, action);
            rebuild();
            toastOwner.current = action;

            appToastManager.add({
                actionProps: {
                    children: i18n.t("common.undo"),
                    onClick: () => {
                        undo(action);
                    }
                },
                id: actionToastId,
                onClose: () => {
                    if (toastOwner.current !== action) return;

                    toastOwner.current = null;
                    commit(action);
                },
                timeout: 0,
                title: i18n.t(actionToasts[kind], { title: bookmark.title })
            });
        },
        [baseSnapshotRef, commit, pending, queryClient, rebuild, undo]
    );

    return useMemo(() => ({ refreshPendingBookmark, requestAction }), [refreshPendingBookmark, requestAction]);
};

const useBookmarkActions = (): BookmarkActionsValue => {
    const context = useContext(BookmarkActionsContext);

    if (!context) {
        throw new Error("useBookmarkActions requires BookmarkActionsProvider.");
    }

    return context;
};

export { BookmarkActionsContext, type BookmarkActionsValue, useBookmarkActions, useBookmarkActionsState };
