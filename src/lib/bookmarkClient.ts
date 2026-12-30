import {
    type Bookmark,
    type BookmarkListFilter,
    type BookmarkPage,
    type BookmarkScope,
    type SavedBookmark,
    type SortBy,
    bookmarkPageSize,
    httpStatus,
    readingTimeRange
} from "./bookmark";
import { type BookmarkListData, insertBookmarkIntoPages, removeBookmarkFromPages } from "./bookmarkCache";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { idParam, parseBookmarkListFilter, queryKeys } from "./query";
import type { BookmarkApi } from "../bookmarkApi";
import type { ReaderContent } from "./readerData";
import { apiFetch } from "./apiFetch";
import { hc } from "hono/client";
import { tagNameKey } from "./tags";

const bookmarkClient = hc<BookmarkApi>("/", { fetch: apiFetch });

type BookmarkActionKind = "archive" | "unarchive" | "delete";

type QuerySnapshot = readonly [QueryKey, BookmarkListData | undefined];

type ContentSnapshot = readonly [QueryKey, ReaderContent | null | undefined];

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

const captureBookmarkContents = (queryClient: QueryClient): readonly ContentSnapshot[] =>
    queryClient.getQueriesData<ReaderContent | null>({ queryKey: queryKeys.bookmarkContents });

const isBookmarkContentKey = (key: QueryKey, contentKey: QueryKey): boolean =>
    key.length === contentKey.length && key.every((part, index) => part === contentKey[index]);

const applyActionToContentSnapshots = (
    snapshots: readonly ContentSnapshot[],
    action: ListChange
): readonly ContentSnapshot[] => {
    if (action.kind !== "archive" && action.kind !== "unarchive") return snapshots;

    const contentKey = queryKeys.bookmarkContent(action.bookmark.id);

    return snapshots.map(([key, data]) =>
        isBookmarkContentKey(key, contentKey) && data
            ? [
                  key,
                  {
                      ...data,
                      archived: action.kind === "archive"
                  }
              ]
            : [key, data]
    );
};

const applyActionToData = (key: QueryKey, data: BookmarkListData, { bookmark, kind }: ListChange): BookmarkListData => {
    const filter = parseBookmarkListFilter(key);

    if (!filter) return data;

    const belongs =
        targetScope[kind] === filter.scope &&
        !filter.query &&
        (filter.readingTime === null || filter.readingTime === readingTimeRange(bookmark.readingTime)) &&
        (!filter.tag || bookmark.tags.some((name) => tagNameKey(name) === tagNameKey(filter.tag)));

    if (kind === "add" && !belongs) return data;

    const pages = kind === "add" ? data.pages : removeBookmarkFromPages(data.pages, bookmark.id);

    return {
        ...data,
        pages: belongs ? insertBookmarkIntoPages(pages, bookmark, filter.sortBy) : pages
    };
};

const applyOptimisticAction = (queryClient: QueryClient, action: ListChange): void => {
    captureBookmarkLists(queryClient).forEach(([key, current]) => {
        if (!current) return;

        const next = applyActionToData(key, current, action);
        if (next !== current) {
            queryClient.setQueryData(key, next);
        }
    });

    if (action.kind === "archive" || action.kind === "unarchive") {
        const contentKey = queryKeys.bookmarkContent(action.bookmark.id);
        const content = queryClient.getQueryData<ReaderContent>(contentKey);

        if (content) {
            queryClient.setQueryData<ReaderContent>(contentKey, { ...content, archived: action.kind === "archive" });
        }
    }
};

const restoreBookmarkLists = (queryClient: QueryClient, snapshots: readonly QuerySnapshot[]): void => {
    snapshots.forEach(([key, data]) => queryClient.setQueryData(key, data));
};

const restoreBookmarkContents = (queryClient: QueryClient, snapshots: readonly ContentSnapshot[]): void => {
    snapshots.forEach(([key, data]) => queryClient.setQueryData<ReaderContent | null | undefined>(key, data));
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

    if (!response.ok) throw new Error("Bookmark action failed.");

    return response;
};

const toBookmark = (saved: SavedBookmark): Bookmark => ({
    ...saved,
    addedAt: new Date(saved.addedAt),
    publishedAt: saved.publishedAt ? new Date(saved.publishedAt) : null
});

type BookmarkWriteFailure = "auth" | "invalid" | "rateLimit" | "save";

type BookmarkWriteResult<TFailure extends string> =
    | { bookmark: Bookmark }
    | { failure: BookmarkWriteFailure | TFailure };

type BookmarkWriteResponse = { ok: true; json: () => Promise<SavedBookmark> } | { ok: false; status: number };

const commonFailures: Partial<Record<number, BookmarkWriteFailure>> = {
    [httpStatus.badRequest]: "invalid",
    [httpStatus.forbidden]: "auth",
    [httpStatus.tooManyRequests]: "rateLimit",
    [httpStatus.unauthorized]: "auth"
};

const requestSavedBookmark = async <TFailure extends string>(
    request: () => Promise<BookmarkWriteResponse>,
    failures: Partial<Record<number, TFailure>>
): Promise<BookmarkWriteResult<TFailure>> => {
    try {
        const response = await request();

        if (!response.ok) {
            return {
                failure: failures[response.status] ?? commonFailures[response.status] ?? "save"
            };
        }

        return {
            bookmark: toBookmark(await response.json())
        };
    } catch {
        return {
            failure: "save"
        };
    }
};

type AddFailure = "duplicate" | "fetch";

type AddBookmarkFailure = BookmarkWriteFailure | AddFailure;

type AddBookmarkResult = BookmarkWriteResult<AddFailure>;

const requestBookmark = (url: URL, tags: string[] = []): Promise<AddBookmarkResult> =>
    requestSavedBookmark(
        () =>
            bookmarkClient.api.bookmarks.$post({
                json: {
                    tags,
                    url: url.href
                }
            }),
        {
            [httpStatus.badGateway]: "fetch",
            [httpStatus.conflict]: "duplicate"
        }
    );

type UpdateBookmarkFailure = BookmarkWriteFailure | "notFound";

type UpdateBookmarkResult = BookmarkWriteResult<"notFound">;

interface UpdateBookmarkInput {
    id: string;
    tags: string[];
    title: string;
}

const requestBookmarkUpdate = ({ id, ...json }: UpdateBookmarkInput): Promise<UpdateBookmarkResult> =>
    requestSavedBookmark(() => bookmarkClient.api.bookmarks[":id"].$put({ ...idParam(id), json }), {
        [httpStatus.notFound]: "notFound"
    });

const fetchBookmarks = async ({
    cursor,
    query,
    readingTime,
    scope,
    sortBy,
    tag = ""
}: BookmarkListFilter & { cursor: string | null; sortBy: SortBy }): Promise<BookmarkPage> => {
    const response = await bookmarkClient.api.bookmarks.$get({
        query: {
            cursor: cursor ?? "",
            limit: String(bookmarkPageSize),
            // oxlint-disable-next-line id-length -- "q" is the search parameter name defined by the API.
            q: query,
            readingTime: readingTime ?? "",
            scope,
            sortBy,
            tag
        }
    });

    if (!response.ok) throw new Error("Could not load bookmarks.");

    const page = await response.json();

    return {
        bookmarks: page.bookmarks.map(toBookmark),
        nextCursor: page.nextCursor,
        related: page.related.map(toBookmark)
    };
};

export {
    type AddBookmarkFailure,
    type AddBookmarkResult,
    applyActionToContentSnapshots,
    applyActionToSnapshots,
    applyOptimisticAction,
    type BookmarkActionKind,
    bookmarkClient,
    captureBookmarkContents,
    captureBookmarkLists,
    type ContentSnapshot,
    fetchBookmarks,
    type PendingBookmarkAction,
    type QuerySnapshot,
    requestBookmark,
    requestBookmarkUpdate,
    restoreBookmarkContents,
    restoreBookmarkLists,
    sendActionRequest,
    toBookmark,
    type UpdateBookmarkFailure,
    type UpdateBookmarkInput,
    type UpdateBookmarkResult
};
