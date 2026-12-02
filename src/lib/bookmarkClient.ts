import {
    type Bookmark,
    type BookmarkListFilter,
    type BookmarkPage,
    type SavedBookmark,
    bookmarkPageSize,
    httpStatus
} from "./bookmark";
import type { BookmarkApi } from "../bookmarkApi";
import type { SortBy } from "./bookmarkSort";
import { authFetch } from "./authFetch";
import { hc } from "hono/client";

const bookmarkClient = hc<BookmarkApi>("/", { fetch: authFetch });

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

        return response.ok
            ? {
                  bookmark: toBookmark(await response.json())
              }
            : {
                  failure: failures[response.status] ?? commonFailures[response.status] ?? "save"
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

const requestBookmarkUpdate = ({ id, tags, title }: UpdateBookmarkInput): Promise<UpdateBookmarkResult> =>
    requestSavedBookmark(
        () =>
            bookmarkClient.api.bookmarks[":id"].$put({
                json: {
                    tags,
                    title
                },
                param: {
                    id
                }
            }),
        {
            [httpStatus.notFound]: "notFound"
        }
    );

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

    if (!response.ok) {
        throw new Error("Could not load bookmarks.");
    }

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
    type BookmarkWriteFailure,
    type BookmarkWriteResult,
    type UpdateBookmarkFailure,
    type UpdateBookmarkInput,
    type UpdateBookmarkResult,
    bookmarkClient,
    fetchBookmarks,
    requestBookmark,
    requestBookmarkUpdate,
    toBookmark
};
