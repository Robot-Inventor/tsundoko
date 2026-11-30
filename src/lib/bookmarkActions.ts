import type { Bookmark, BookmarkPage, BookmarkScope } from "./bookmark";
import { type BookmarkListData, insertBookmarkIntoPages, removeBookmarkFromPages } from "./bookmarkListCache";
import { type BookmarkListKeyFilter, parseBookmarkListFilter, queryKeys } from "./queryKeys";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { bookmarkClient } from "./bookmarkClient";
import { tagNameKey } from "./tags";

type BookmarkActionKind = "archive" | "unarchive" | "delete";

type QuerySnapshot = readonly [QueryKey, BookmarkListData | undefined];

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
    filter: BookmarkListKeyFilter;
    pages: BookmarkPage[];
}

const applyAction = ({ action, filter, pages }: ApplyActionInput): BookmarkPage[] => {
    const targetScope = actionTargetsScope(action.kind);
    const kept = removeBookmarkFromPages(pages, action.bookmark.id);
    // A cached search or tag list only receives the bookmark when it would actually show it.
    const belongs =
        targetScope === filter.scope &&
        !filter.query &&
        (!filter.tag || action.bookmark.tags.some((name) => tagNameKey(name) === tagNameKey(filter.tag)));

    return belongs ? insertBookmarkIntoPages(kept, action.bookmark, filter.sortBy) : kept;
};

// A cached list's key carries the filter needed to place an optimistic insert correctly.
const applyActionToData = (
    key: QueryKey,
    data: BookmarkListData,
    action: Pick<PendingBookmarkAction, "bookmark" | "kind">
): BookmarkListData => {
    const filter = parseBookmarkListFilter(key);

    return filter
        ? {
              ...data,
              pages: applyAction({
                  action,
                  filter,
                  pages: data.pages
              })
          }
        : data;
};

// Optimistic writes go straight into every cached list, so a page remount after closing the reader
// already sees the pending result. Reconciliation always rebuilds from one base snapshot.
const applyOptimisticAction = (
    queryClient: QueryClient,
    action: Pick<PendingBookmarkAction, "bookmark" | "kind">
): void => {
    queryClient.getQueriesData<BookmarkListData>({ queryKey: queryKeys.bookmarkLists }).forEach(([key, current]) => {
        if (current) {
            queryClient.setQueryData<BookmarkListData>(key, applyActionToData(key, current, action));
        }
    });
};

const captureBookmarkLists = (queryClient: QueryClient): readonly QuerySnapshot[] =>
    queryClient.getQueriesData<BookmarkListData>({ queryKey: queryKeys.bookmarkLists });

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
    snapshots.map(([key, data]) => [key, data ? applyActionToData(key, data, action) : data]);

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
