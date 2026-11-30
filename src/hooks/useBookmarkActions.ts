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

    // Every visible state is `base + pending`. Rebuilding it after any action settles keeps multiple
    // pending actions composable and makes a failed or undone action fall back to server truth.
    const rebuild = useCallback((): void => {
        const base = baseSnapshot.current;

        if (!base) {
            return;
        }

        restoreBookmarkLists(queryClient, base);
        pending.current.forEach((action) => {
            applyOptimisticAction(queryClient, action);
        });
    }, [queryClient]);

    const { mutate } = useMutation({
        mutationFn: sendActionRequest,
        onError: (_error, action) => {
            // A superseded request must not undo the action that replaced it.
            if (pending.current.get(action.bookmark.id) !== action) {
                return;
            }

            pending.current.delete(action.bookmark.id);
            rebuild();
            notifyError(errorMessage("bookmark.actionFailed"), errorToastId);
        },
        onSuccess: (_response, action) => {
            if (pending.current.get(action.bookmark.id) !== action) {
                // A newer action was undone while this request was in flight; the server has
                // committed this one, so let a refetch correct the cache.
                if (!pending.current.has(action.bookmark.id)) {
                    void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkLists });
                }

                return;
            }

            pending.current.delete(action.bookmark.id);

            if (baseSnapshot.current) {
                baseSnapshot.current = applyActionToSnapshots(baseSnapshot.current, action);
            }

            // Other pending actions stay visible on top of the updated base snapshot.
            if (pending.current.size) {
                rebuild();

                return;
            }

            baseSnapshot.current = null;

            // A list fetched while this action was still pending may not have seen it yet, and a
            // concurrent mutation's invalidation can refetch it with the pre-action row. Re-applying
            // the action is idempotent and avoids refetching every loaded page.
            applyOptimisticAction(queryClient, action);

            // Deleting the last bookmark using a tag changes the sidebar, too.
            if (action.kind === "delete") {
                void queryClient.invalidateQueries({ queryKey: queryKeys.tags });
            }
        }
    });

    const undo = useCallback(
        (id: string): void => {
            const action = pending.current.get(id);

            if (!action) {
                return;
            }

            clearTimeout(action.timer);
            pending.current.delete(id);
            rebuild();

            if (!pending.current.size) {
                baseSnapshot.current = null;
            }

            if (toastOwner.current === action) {
                toastOwner.current = null;
                appToastManager.close(actionToastId);
            }
        },
        [rebuild]
    );

    const commit = useCallback(
        (action: PendingBookmarkAction): void => {
            // A newer action for this bookmark may have replaced this one while its timer ran.
            if (pending.current.get(action.bookmark.id) !== action) {
                return;
            }

            // Base UI pauses its auto-dismiss while hovered; timeout: 0 makes the commit timer
            // the only automatic clock. A user-initiated close has its own path below.
            if (toastOwner.current === action) {
                toastOwner.current = null;
                appToastManager.close(actionToastId);
            }

            mutate(action);
        },
        [mutate]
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
                    // The × button, a swipe, or Escape dismisses the toast: send the request now
                    // instead of leaving an invisible pending action until the timer expires.
                    if (toastOwner.current !== action || pending.current.get(bookmark.id) !== action) {
                        return;
                    }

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

    // An edit while an action is pending changes the copy an unarchive would insert. Rebuild so
    // views never show the pre-edit version.
    const refreshPendingBookmark = useCallback(
        (bookmark: Bookmark): void => {
            const action = pending.current.get(bookmark.id);

            if (!action) {
                return;
            }

            action.bookmark = bookmark;
            rebuild();
        },
        [rebuild]
    );

    return useMemo(() => ({ refreshPendingBookmark, requestAction }), [refreshPendingBookmark, requestAction]);
};

// Lives above the router outlet so list items and their dialogs share the same pending actions.
const useBookmarkActions = (): BookmarkActionsValue => {
    const context = useContext(BookmarkActionsContext);

    if (!context) {
        throw new Error("useBookmarkActions requires BookmarkActionsProvider.");
    }

    return context;
};

export { BookmarkActionsContext, type BookmarkActionsValue, useBookmarkActions, useBookmarkActionsState };
