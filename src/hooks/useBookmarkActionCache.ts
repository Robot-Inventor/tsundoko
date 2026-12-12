import {
    type PendingBookmarkAction,
    type QuerySnapshot,
    applyActionToSnapshots,
    applyOptimisticAction,
    restoreBookmarkLists,
    sendActionRequest
} from "../lib/bookmarkActions";
import { type QueryClient, useMutation } from "@tanstack/react-query";
import { parseBookmarkListFilter, queryKeys } from "../lib/queryKeys";
import { useCallback, useRef } from "react";
import type { Bookmark } from "../lib/bookmark";
import { errorMessage } from "../lib/errorMessage";
import { notifyError } from "../lib/appToast";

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

export { useBookmarkActionCache };
