import type { Bookmark, BookmarkScope } from "./bookmark";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { type SortBy, insertBySortBy } from "./bookmarkSort";
import { parseBookmarkListFilter, queryKeys } from "./queryKeys";
import { bookmarkClient } from "./bookmarkClient";

type BookmarkActionKind = "archive" | "unarchive" | "delete";

type QuerySnapshot = readonly [QueryKey, unknown];

interface PendingBookmarkAction {
    bookmark: Bookmark;
    kind: BookmarkActionKind;
    timer: number;
}

// The scope the bookmark belongs to while the action is pending; deletes belong to neither.
const actionTargetsScope = (kind: BookmarkActionKind): BookmarkScope | null => {
    if (kind === "archive") {
        return "archived";
    }

    return kind === "unarchive" ? "active" : null;
};

interface ApplyActionInput {
    action: Pick<PendingBookmarkAction, "bookmark" | "kind">;
    bookmarks: Bookmark[];
    scope: BookmarkScope;
    sortBy: SortBy;
}

const applyAction = ({ action, bookmarks, scope, sortBy }: ApplyActionInput): Bookmark[] => {
    const targetScope = actionTargetsScope(action.kind);
    const kept = bookmarks.filter((candidate) => candidate.id !== action.bookmark.id);

    return targetScope === scope ? insertBySortBy(kept, action.bookmark, sortBy) : kept;
};

// A cached list's key carries the filter needed to place an optimistic insert correctly.
const applyActionToQuery = (
    key: QueryKey,
    bookmarks: Bookmark[],
    action: Pick<PendingBookmarkAction, "bookmark" | "kind">
): Bookmark[] => {
    const filter = parseBookmarkListFilter(key);

    return filter
        ? applyAction({
              action,
              bookmarks,
              scope: filter.scope,
              sortBy: filter.sortBy
          })
        : bookmarks;
};

// Optimistic writes go straight into every cached list, so a page remount after closing the reader
// already sees the pending result. Reconciliation always rebuilds from one base snapshot.
const applyOptimisticAction = (
    queryClient: QueryClient,
    action: Pick<PendingBookmarkAction, "bookmark" | "kind">
): void => {
    queryClient.getQueriesData<Bookmark[]>({ queryKey: queryKeys.bookmarkLists }).forEach(([key, current]) => {
        if (current) {
            queryClient.setQueryData<Bookmark[]>(key, applyActionToQuery(key, current, action));
        }
    });
};

const captureBookmarkLists = (queryClient: QueryClient): readonly QuerySnapshot[] =>
    queryClient.getQueriesData<Bookmark[]>({ queryKey: queryKeys.bookmarkLists });

const restoreBookmarkLists = (queryClient: QueryClient, snapshots: readonly QuerySnapshot[]): void => {
    snapshots.forEach(([key, data]) => {
        queryClient.setQueryData(key, data);
    });
};

// A committed action changes the base snapshot: remaining pending actions must be replayed on top
// of the server's new truth, not on top of the pre-action state.
const applyActionToSnapshots = (
    snapshots: readonly QuerySnapshot[],
    action: Pick<PendingBookmarkAction, "bookmark" | "kind">
): readonly QuerySnapshot[] =>
    snapshots.map(([key, data]) => [
        key,
        Array.isArray(data) ? applyActionToQuery(key, data as Bookmark[], action) : data
    ]);

const sendActionRequest = async ({ bookmark, kind }: PendingBookmarkAction): Promise<Response> => {
    const params = {
        param: {
            id: bookmark.id
        }
    } as const;

    const response =
        kind === "delete"
            ? await bookmarkClient.api.bookmarks[":id"].$delete(params)
            : await bookmarkClient.api.bookmarks[":id"].$patch({
                  ...params,
                  json: {
                      // A Date serializes to the ISO string the server's date morph expects.
                      archivedAt: kind === "archive" ? new Date() : null
                  }
              });

    // A resolved Response can still be a 401, 404 or 500; those must roll the optimistic write back.
    if (!response.ok) {
        throw new Error("Bookmark action failed.");
    }

    return response;
};

export {
    type BookmarkActionKind,
    type PendingBookmarkAction,
    type QuerySnapshot,
    applyOptimisticAction,
    applyActionToSnapshots,
    captureBookmarkLists,
    restoreBookmarkLists,
    sendActionRequest
};
