import {
    type BookmarkActionKind,
    type PendingBookmarkAction,
    type QuerySnapshot,
    applyActionToSnapshots,
    applyOptimisticAction,
    captureBookmarkLists,
    restoreBookmarkLists,
    sendActionRequest
} from "../lib/bookmarkClient";
import { type QueryClient, useMutation, useQueryClient } from "@tanstack/react-query";
import { appToastManager, notifyError, parseBookmarkListFilter, queryKeys, toastTimeoutMs } from "../lib/client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from "react";
import { errorMessage, i18n } from "../lib/i18n";
import type { Bookmark } from "../lib/bookmark";

interface BookmarkActionCache {
    baseSnapshotRef: React.RefObject<readonly QuerySnapshot[] | null>;
    mutate: (action: PendingBookmarkAction) => void;
    pending: React.RefObject<Map<string, PendingBookmarkAction>>;
    rebuild: () => void;
    refreshPendingBookmark: (bookmark: Bookmark) => void;
}

const errorToastId = "bookmark-action-error";

const useBookmarkActionCache = (queryClient: QueryClient): BookmarkActionCache => {
    const pending = useRef(new Map<string, PendingBookmarkAction>());
    const baseSnapshotRef = useRef<readonly QuerySnapshot[] | null>(null);
    const searchesStale = useRef(false);

    const invalidateStaleSearches = useCallback((): void => {
        if (!searchesStale.current) return;

        searchesStale.current = false;
        void queryClient.invalidateQueries({
            predicate: (query) => {
                const filter = parseBookmarkListFilter(query.queryKey);

                return filter !== null && Boolean(filter.query);
            }
        });
    }, [queryClient]);

    const rebuild = useCallback((): void => {
        const base = baseSnapshotRef.current;

        if (!base) return;

        restoreBookmarkLists(queryClient, base);
        pending.current.forEach((action) => {
            applyOptimisticAction(queryClient, action);
        });

        if (!pending.current.size) {
            invalidateStaleSearches();
        }
    }, [invalidateStaleSearches, queryClient]);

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

            if (action.kind === "archive" || action.kind === "unarchive") {
                searchesStale.current = true;
            }

            if (baseSnapshotRef.current) {
                baseSnapshotRef.current = applyActionToSnapshots(baseSnapshotRef.current, action);
            }

            if (pending.current.size) {
                rebuild();

                return;
            }

            baseSnapshotRef.current = null;
            applyOptimisticAction(queryClient, action);
            invalidateStaleSearches();

            if (action.kind === "delete") {
                void queryClient.invalidateQueries({ queryKey: queryKeys.tags });
            }
        }
    });

    const refreshPendingBookmark = useCallback(
        (bookmark: Bookmark): void => {
            const action = pending.current.get(bookmark.id);

            if (!action) return;

            action.bookmark = bookmark;
            rebuild();
        },
        [rebuild]
    );

    return {
        baseSnapshotRef,
        mutate,
        pending,
        rebuild,
        refreshPendingBookmark
    };
};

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
        throw new Error("useBookmarkActions requires BookmarkActionsContext.");
    }

    return context;
};

export { BookmarkActionsContext, useBookmarkActions, useBookmarkActionsState };
