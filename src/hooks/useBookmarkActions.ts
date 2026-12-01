import {
    type BookmarkActionKind,
    type PendingBookmarkAction,
    type QuerySnapshot,
    applyActionToSnapshots,
    applyOptimisticAction,
    captureBookmarkLists,
    restoreBookmarkLists,
    sendActionRequest
} from "../lib/bookmarkActions";
import { appToastManager, notifyError, toastTimeoutMs } from "../lib/appToast";
import { createContext, useCallback, useContext, useMemo, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Bookmark } from "../lib/bookmark";
import { errorMessage } from "../lib/errorMessage";
import { i18n } from "../lib/i18n";
import { queryKeys } from "../lib/queryKeys";

const actionToastId = "bookmark-action";
const errorToastId = "bookmark-action-error";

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

// oxlint-disable-next-line max-lines-per-function -- Undo timing, toasts, and cache reconciliation form one transaction that must stay together.
const useBookmarkActionsState = (): BookmarkActionsValue => {
    const queryClient = useQueryClient();
    const pending = useRef(new Map<string, PendingBookmarkAction>());
    const toastOwner = useRef<PendingBookmarkAction | null>(null);
    const baseSnapshot = useRef<readonly QuerySnapshot[] | null>(null);

    const rebuild = useCallback((): void => {
        const base = baseSnapshot.current;

        if (!base) return;

        restoreBookmarkLists(queryClient, base);
        pending.current.forEach((action) => {
            applyOptimisticAction(queryClient, action);
        });
    }, [queryClient]);

    const closeToast = useCallback((action: PendingBookmarkAction): void => {
        if (toastOwner.current !== action) return;

        toastOwner.current = null;
        appToastManager.close(actionToastId);
    }, []);

    const { mutate } = useMutation({
        mutationFn: sendActionRequest,
        onError: (_error, action) => {
            if (pending.current.get(action.bookmark.id) !== action) return;

            pending.current.delete(action.bookmark.id);
            rebuild();
            notifyError(errorMessage("bookmark.actionFailed"), errorToastId);
        },
        onSuccess: (_response, action) => {
            if (pending.current.get(action.bookmark.id) !== action) {
                if (!pending.current.has(action.bookmark.id)) {
                    void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkLists });
                }

                return;
            }

            pending.current.delete(action.bookmark.id);

            if (baseSnapshot.current) {
                baseSnapshot.current = applyActionToSnapshots(baseSnapshot.current, action);
            }

            if (pending.current.size) {
                rebuild();

                return;
            }

            baseSnapshot.current = null;
            applyOptimisticAction(queryClient, action);

            if (action.kind === "delete") {
                void queryClient.invalidateQueries({ queryKey: queryKeys.tags });
            }
        }
    });

    const undo = useCallback(
        (id: string): void => {
            const action = pending.current.get(id);

            if (!action) return;

            clearTimeout(action.timer);
            pending.current.delete(id);
            rebuild();

            if (!pending.current.size) {
                baseSnapshot.current = null;
            }

            closeToast(action);
        },
        [closeToast, rebuild]
    );

    const commit = useCallback(
        (action: PendingBookmarkAction): void => {
            if (pending.current.get(action.bookmark.id) !== action) return;

            closeToast(action);
            mutate(action);
        },
        [closeToast, mutate]
    );

    const requestAction = useCallback(
        (kind: BookmarkActionKind, bookmark: Bookmark): void => {
            const previous = pending.current.get(bookmark.id);

            if (previous) {
                clearTimeout(previous.timer);
            }

            if (!pending.current.size) {
                void queryClient.cancelQueries({ queryKey: queryKeys.bookmarkLists });
                baseSnapshot.current = captureBookmarkLists(queryClient);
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
                        undo(bookmark.id);
                    }
                },
                id: actionToastId,
                onClose: () => {
                    if (toastOwner.current !== action || pending.current.get(bookmark.id) !== action) return;

                    toastOwner.current = null;
                    clearTimeout(action.timer);
                    commit(action);
                },
                timeout: 0,
                title: i18n.t(actionToasts[kind], { title: bookmark.title })
            });
        },
        [commit, queryClient, rebuild, undo]
    );

    const refreshPendingBookmark = useCallback(
        (bookmark: Bookmark): void => {
            const action = pending.current.get(bookmark.id);

            if (!action) return;

            action.bookmark = bookmark;
            rebuild();
        },
        [rebuild]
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
