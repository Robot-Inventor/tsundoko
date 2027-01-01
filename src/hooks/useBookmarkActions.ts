import * as bookmark from "../lib/bookmarkClient";
import { type QueryClient, useMutation, useQueryClient } from "@tanstack/react-query";
import { appToastManager, notifyError, toastTimeoutMs } from "../lib/client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { parseBookmarkListFilter, queryKeys } from "../lib/query";
import type { Bookmark } from "../lib/bookmark";
import { collapseAnimationMs } from "../lib/swipe";
import { errorMessage } from "../lib/i18n";
import { useTranslation } from "react-i18next";

const actionToastId = "bookmark-action";
const actionToasts = {
    archive: "bookmark.toastArchive",
    delete: "bookmark.toastDelete",
    unarchive: "bookmark.toastUnarchive"
} as const satisfies Record<bookmark.BookmarkActionKind, string>;

interface BookmarkActionsValue {
    refreshPendingBookmark: (bookmark: Bookmark) => void;
    requestAction: (kind: bookmark.BookmarkActionKind, bookmark: Bookmark) => void;
    restoringBookmarkId: string | null;
}

const BookmarkActionsContext = createContext<BookmarkActionsValue | null>(null);

type BookmarkActionCache = readonly [
    React.RefObject<Map<string, bookmark.PendingBookmarkAction>>,
    React.RefObject<readonly bookmark.QuerySnapshot[] | null>,
    React.RefObject<readonly bookmark.ContentSnapshot[] | null>,
    () => void,
    (next: Bookmark) => void,
    (action: bookmark.PendingBookmarkAction) => void
];

const applyActionToBaseSnapshots = (
    baseSnapshotRef: React.RefObject<readonly bookmark.QuerySnapshot[] | null>,
    baseContentSnapshotRef: React.RefObject<readonly bookmark.ContentSnapshot[] | null>,
    action: bookmark.PendingBookmarkAction
): void => {
    if (baseSnapshotRef.current) {
        baseSnapshotRef.current = bookmark.applyActionToSnapshots(baseSnapshotRef.current, action);
    }

    if (baseContentSnapshotRef.current) {
        baseContentSnapshotRef.current = bookmark.applyActionToContentSnapshots(baseContentSnapshotRef.current, action);
    }
};

const useBookmarkActionCache = (queryClient: QueryClient): BookmarkActionCache => {
    const pending = useRef(new Map<string, bookmark.PendingBookmarkAction>());
    const baseSnapshotRef = useRef<readonly bookmark.QuerySnapshot[] | null>(null);
    const baseContentSnapshotRef = useRef<readonly bookmark.ContentSnapshot[] | null>(null);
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
        if (baseContentSnapshotRef.current) {
            bookmark.restoreBookmarkContents(queryClient, baseContentSnapshotRef.current);
        }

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

                    if (action.kind !== "delete") {
                        void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkContent(action.bookmark.id) });
                    }
                }

                return;
            }

            pending.current.delete(action.bookmark.id);

            if (action.kind !== "delete") {
                searchesStale.current = true;
                void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkContent(action.bookmark.id) });
            }

            applyActionToBaseSnapshots(baseSnapshotRef, baseContentSnapshotRef, action);

            if (pending.current.size) {
                rebuild();

                return;
            }

            baseSnapshotRef.current = null;
            baseContentSnapshotRef.current = null;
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

    return [pending, baseSnapshotRef, baseContentSnapshotRef, rebuild, refreshPendingBookmark, mutate] as const;
};

interface BookmarkUndoOptions {
    baseContentSnapshotRef: React.RefObject<readonly bookmark.ContentSnapshot[] | null>;
    baseSnapshotRef: React.RefObject<readonly bookmark.QuerySnapshot[] | null>;
    pending: React.RefObject<Map<string, bookmark.PendingBookmarkAction>>;
    rebuild: () => void;
    toastOwnerRef: React.RefObject<bookmark.PendingBookmarkAction | null>;
}

const useBookmarkUndo = ({
    baseContentSnapshotRef,
    baseSnapshotRef,
    pending,
    rebuild,
    toastOwnerRef
}: BookmarkUndoOptions): readonly [string | null, (action: bookmark.PendingBookmarkAction) => void] => {
    const [restoringBookmarkId, setRestoringBookmarkId] = useState<string | null>(null);
    const restoreTimer = useRef<number | null>(null);

    const undo = useCallback(
        (action: bookmark.PendingBookmarkAction): void => {
            if (toastOwnerRef.current !== action) return;

            clearTimeout(action.timer);
            setRestoringBookmarkId(action.bookmark.id);

            if (restoreTimer.current !== null) {
                clearTimeout(restoreTimer.current);
            }

            restoreTimer.current = window.setTimeout(() => {
                restoreTimer.current = null;
                setRestoringBookmarkId(null);
            }, collapseAnimationMs);

            pending.current.delete(action.bookmark.id);
            rebuild();

            if (!pending.current.size) {
                baseSnapshotRef.current = null;
                baseContentSnapshotRef.current = null;
            }

            toastOwnerRef.current = null;
            appToastManager.close(actionToastId);
        },
        [baseContentSnapshotRef, baseSnapshotRef, pending, rebuild, toastOwnerRef]
    );

    return [restoringBookmarkId, undo] as const;
};

const useBookmarkActionsState = (): BookmarkActionsValue => {
    const queryClient = useQueryClient();
    const { t: translate } = useTranslation();
    const [pending, baseSnapshotRef, baseContentSnapshotRef, rebuild, refreshPendingBookmark, mutate] =
        useBookmarkActionCache(queryClient);

    const toastOwnerRef = useRef<bookmark.PendingBookmarkAction | null>(null);
    const [restoringBookmarkId, undo] = useBookmarkUndo({
        baseContentSnapshotRef,
        baseSnapshotRef,
        pending,
        rebuild,
        toastOwnerRef
    });

    const commit = useCallback(
        (action: bookmark.PendingBookmarkAction): void => {
            if (!action.timer || pending.current.get(action.bookmark.id) !== action) return;

            clearTimeout(action.timer);
            delete action.timer;
            if (toastOwnerRef.current === action) {
                toastOwnerRef.current = null;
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
                baseContentSnapshotRef.current = bookmark.captureBookmarkContents(queryClient);
            }

            const action: bookmark.PendingBookmarkAction = {
                bookmark: bookmarkInput,
                kind
            };

            action.timer = window.setTimeout(commit, toastTimeoutMs, action);
            pending.current.set(bookmarkInput.id, action);
            rebuild();
            toastOwnerRef.current = action;

            appToastManager.add({
                actionProps: {
                    children: translate("common.undo"),
                    onClick: () => {
                        undo(action);
                    }
                },
                id: actionToastId,
                onClose: () => {
                    if (toastOwnerRef.current !== action) return;

                    toastOwnerRef.current = null;
                    commit(action);
                },
                timeout: 0,
                title: translate(actionToasts[kind], { title: bookmarkInput.title })
            });
        },
        [baseContentSnapshotRef, baseSnapshotRef, commit, pending, queryClient, rebuild, translate, undo]
    );

    return useMemo(
        () => ({ refreshPendingBookmark, requestAction, restoringBookmarkId }),
        [refreshPendingBookmark, requestAction, restoringBookmarkId]
    );
};

const useBookmarkActions = (): BookmarkActionsValue => {
    const context = useContext(BookmarkActionsContext);

    if (!context) throw new Error("useBookmarkActions requires BookmarkActionsContext.");

    return context;
};

export { BookmarkActionsContext, useBookmarkActionsState, useBookmarkActions };
