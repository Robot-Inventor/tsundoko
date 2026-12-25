import * as bookmark from "../lib/bookmarkClient";
import { type QueryClient, useMutation, useQueryClient } from "@tanstack/react-query";
import { appToastManager, notifyError, parseBookmarkListFilter, queryKeys, toastTimeoutMs } from "../lib/client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from "react";
import { errorMessage, i18n } from "../lib/i18n";
import type { Bookmark } from "../lib/bookmark";

const actionToastId = "bookmark-action";
const actionToasts = {
    archive: "bookmark.toastArchive",
    delete: "bookmark.toastDelete",
    unarchive: "bookmark.toastUnarchive"
} as const satisfies Record<bookmark.BookmarkActionKind, string>;

interface BookmarkActionsValue {
    refreshPendingBookmark: (bookmark: Bookmark) => void;
    requestAction: (kind: bookmark.BookmarkActionKind, bookmark: Bookmark) => void;
}

const BookmarkActionsContext = createContext<BookmarkActionsValue | null>(null);

const useBookmarkActionCache = (
    queryClient: QueryClient
): readonly [
    React.RefObject<Map<string, bookmark.PendingBookmarkAction>>,
    React.RefObject<readonly bookmark.QuerySnapshot[] | null>,
    () => void,
    (next: Bookmark) => void,
    (action: bookmark.PendingBookmarkAction) => void
] => {
    const pending = useRef(new Map<string, bookmark.PendingBookmarkAction>());
    const baseSnapshotRef = useRef<readonly bookmark.QuerySnapshot[] | null>(null);
    const searchesStale = useRef(false);

    const invalidateStaleSearches = useCallback((): void => {
        if (!searchesStale.current) return;

        searchesStale.current = false;
        void queryClient.invalidateQueries({
            predicate: (query) => Boolean(parseBookmarkListFilter(query.queryKey)?.query)
        });
    }, [queryClient]);

    const rebuild = useCallback((): void => {
        const base = baseSnapshotRef.current;

        if (!base) return;

        bookmark.restoreBookmarkLists(queryClient, base);
        pending.current.forEach((action) => {
            bookmark.applyOptimisticAction(queryClient, action);
        });

        if (!pending.current.size) {
            invalidateStaleSearches();
        }
    }, [invalidateStaleSearches, queryClient]);

    const { mutate } = useMutation({
        mutationFn: bookmark.sendActionRequest,
        onError: (_error, action) => {
            if (pending.current.get(action.bookmark.id) !== action) return;

            pending.current.delete(action.bookmark.id);
            rebuild();
            notifyError(errorMessage("bookmark.actionFailed"), "bookmark-action-error");
        },
        onSuccess: (_response, action) => {
            if (pending.current.get(action.bookmark.id) !== action) {
                if (!pending.current.has(action.bookmark.id)) {
                    void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkLists });
                }

                return;
            }

            pending.current.delete(action.bookmark.id);

            if (action.kind !== "delete") {
                searchesStale.current = true;
            }

            if (baseSnapshotRef.current) {
                baseSnapshotRef.current = bookmark.applyActionToSnapshots(baseSnapshotRef.current, action);
            }

            if (pending.current.size) {
                rebuild();

                return;
            }

            baseSnapshotRef.current = null;
            bookmark.applyOptimisticAction(queryClient, action);
            invalidateStaleSearches();

            if (action.kind === "delete") {
                void queryClient.invalidateQueries({ queryKey: queryKeys.tags });
            }
        }
    });

    const refreshPendingBookmark = useCallback(
        (next: Bookmark): void => {
            const action = pending.current.get(next.id);

            if (!action) return;

            action.bookmark = next;
            rebuild();
        },
        [rebuild]
    );

    return [pending, baseSnapshotRef, rebuild, refreshPendingBookmark, mutate] as const;
};

const useBookmarkActionsState = (): BookmarkActionsValue => {
    const queryClient = useQueryClient();
    const [pending, baseSnapshotRef, rebuild, refreshPendingBookmark, mutate] = useBookmarkActionCache(queryClient);
    const toastOwner = useRef<bookmark.PendingBookmarkAction | null>(null);

    const undo = useCallback(
        (action: bookmark.PendingBookmarkAction): void => {
            if (toastOwner.current !== action) return;

            clearTimeout(action.timer);
            pending.current.delete(action.bookmark.id);
            rebuild();

            if (!pending.current.size) {
                baseSnapshotRef.current = null;
            }

            toastOwner.current = null;
            appToastManager.close(actionToastId);
        },
        [baseSnapshotRef, pending, rebuild]
    );

    const commit = useCallback(
        (action: bookmark.PendingBookmarkAction): void => {
            if (!action.timer || pending.current.get(action.bookmark.id) !== action) return;

            clearTimeout(action.timer);
            delete action.timer;
            if (toastOwner.current === action) {
                toastOwner.current = null;
                appToastManager.close(actionToastId);
            }

            mutate(action);
        },
        [mutate, pending]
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
        (kind: bookmark.BookmarkActionKind, bookmarkInput: Bookmark): void => {
            clearTimeout(pending.current.get(bookmarkInput.id)?.timer);

            if (!pending.current.size) {
                void queryClient.cancelQueries({ queryKey: queryKeys.bookmarkLists });
                baseSnapshotRef.current = bookmark.captureBookmarkLists(queryClient);
            }

            const action: bookmark.PendingBookmarkAction = {
                bookmark: bookmarkInput,
                kind
            };

            action.timer = window.setTimeout(commit, toastTimeoutMs, action);
            pending.current.set(bookmarkInput.id, action);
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
                title: i18n.t(actionToasts[kind], { title: bookmarkInput.title })
            });
        },
        [baseSnapshotRef, commit, pending, queryClient, rebuild, undo]
    );

    return useMemo(() => ({ refreshPendingBookmark, requestAction }), [refreshPendingBookmark, requestAction]);
};

const useBookmarkActions = (): BookmarkActionsValue => {
    const context = useContext(BookmarkActionsContext);

    if (!context) throw new Error("useBookmarkActions requires BookmarkActionsContext.");

    return context;
};

export { BookmarkActionsContext, useBookmarkActionsState, useBookmarkActions };
