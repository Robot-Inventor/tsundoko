import { type Bookmark, type BookmarkScope, readingTimeRange } from "./bookmark";
import { type BookmarkListData, insertBookmarkIntoPages, removeBookmarkFromPages } from "./bookmarkListCache";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { parseBookmarkListFilter, queryKeys } from "./queryKeys";
import { bookmarkClient } from "./bookmarkClient";
import { idParam } from "./authFetch";
import { tagNameKey } from "./tags";

type BookmarkActionKind = "archive" | "unarchive" | "delete";

type QuerySnapshot = readonly [QueryKey, BookmarkListData | undefined];

interface PendingBookmarkAction {
    bookmark: Bookmark;
    kind: BookmarkActionKind;
    timer?: number;
}

const targetScope = {
    add: "active",
    archive: "archived",
    delete: null,
    unarchive: "active"
} as const satisfies Record<BookmarkActionKind | "add", BookmarkScope | null>;

interface ListChange {
    bookmark: Bookmark;
    kind: keyof typeof targetScope;
}

const captureBookmarkLists = (queryClient: QueryClient): readonly QuerySnapshot[] =>
    queryClient.getQueriesData<BookmarkListData>({ queryKey: queryKeys.bookmarkLists });

const applyActionToData = (key: QueryKey, data: BookmarkListData, { bookmark, kind }: ListChange): BookmarkListData => {
    const filter = parseBookmarkListFilter(key);

    if (!filter) {
        return data;
    }

    const belongs =
        targetScope[kind] === filter.scope &&
        !filter.query &&
        (filter.readingTime === null || filter.readingTime === readingTimeRange(bookmark.readingTime)) &&
        (!filter.tag || bookmark.tags.some((name) => tagNameKey(name) === tagNameKey(filter.tag)));

    if (kind === "add" && !belongs) {
        return data;
    }

    const pages = kind === "add" ? data.pages : removeBookmarkFromPages(data.pages, bookmark.id);

    return {
        ...data,
        pages: belongs ? insertBookmarkIntoPages(pages, bookmark, filter.sortBy) : pages
    };
};

const applyOptimisticAction = (queryClient: QueryClient, action: ListChange): void => {
    captureBookmarkLists(queryClient).forEach(([key, current]) => {
        if (current) {
            const next = applyActionToData(key, current, action);
            if (next !== current) {
                queryClient.setQueryData(key, next);
            }
        }
    });
};

const restoreBookmarkLists = (queryClient: QueryClient, snapshots: readonly QuerySnapshot[]): void => {
    snapshots.forEach(([key, data]) => {
        queryClient.setQueryData(key, data);
    });
};

const applyActionToSnapshots = (snapshots: readonly QuerySnapshot[], action: ListChange): readonly QuerySnapshot[] =>
    snapshots.map(([key, data]) => [key, data ? applyActionToData(key, data, action) : data]);

const actionRequestOptions = {
    init: {
        keepalive: true
    }
} as const;

const sendActionRequest = async ({ bookmark, kind }: PendingBookmarkAction): Promise<Response> => {
    const params = idParam(bookmark.id);
    const response =
        kind === "delete"
            ? await bookmarkClient.api.bookmarks[":id"].$delete(params, actionRequestOptions)
            : await bookmarkClient.api.bookmarks[":id"].$patch(
                  {
                      ...params,
                      json: {
                          archivedAt: kind === "archive" ? new Date() : null
                      }
                  },
                  actionRequestOptions
              );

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
