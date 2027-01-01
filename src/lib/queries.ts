import { type Account, listTokens, meClient, tagClient } from "./tagClient";
import {
    type BookmarkListFilter,
    type BookmarkPage,
    type BookmarkScope,
    type SavedBookmark,
    type SortBy,
    defaultSortBy
} from "./bookmark";
import { type BookmarkListKeyFilter, idParam, longCacheTimeMs, queryKeys } from "./query";
import {
    type InfiniteData,
    type QueryClient,
    type UndefinedInitialDataInfiniteOptions,
    type UndefinedInitialDataOptions,
    infiniteQueryOptions,
    queryOptions
} from "@tanstack/react-query";
import { bookmarkClient, fetchBookmarks } from "./bookmarkClient";
import type { ListSearch } from "./search";
import { apiFetch } from "./apiFetch";
import { type } from "arktype";

const authStatus = type({ needsSetup: "boolean", signUpEnabled: "boolean" });
const sessionResponse = type({ "session?": "unknown" });

type AuthState = typeof authStatus.infer & { signedIn: boolean };

const fetchSignedIn = async (): Promise<boolean> => {
    const response = await apiFetch("/api/auth/get-session");

    if (!response.ok) throw new Error("Could not load the authentication state.");

    const parsed = sessionResponse(await response.json().catch(() => null));

    return !(parsed instanceof type.errors) && typeof parsed.session === "object" && parsed.session !== null;
};

const sessionQuery = queryOptions({
    queryFn: fetchSignedIn,
    queryKey: queryKeys.session
});

const authStateQuery = queryOptions({
    queryFn: async (): Promise<AuthState> => {
        const [statusResponse, signedIn] = await Promise.all([apiFetch("/api/auth/status"), fetchSignedIn()]);

        if (!statusResponse.ok) {
            throw new Error("Could not load the authentication state.");
        }

        const status = authStatus(await statusResponse.json());

        if (status instanceof type.errors) {
            throw new Error("Could not load the authentication state.");
        }

        return {
            needsSetup: status.needsSetup,
            signUpEnabled: status.signUpEnabled,
            signedIn
        };
    },
    queryKey: queryKeys.auth,
    staleTime: Number.POSITIVE_INFINITY
});

const accountQuery = queryOptions({
    gcTime: longCacheTimeMs,
    queryFn: async (): Promise<Account> => {
        const response = await meClient.api.me.$get();

        if (!response.ok) throw new Error("Could not load the account.");

        return response.json();
    },
    queryKey: queryKeys.account
});

const tagsQuery = queryOptions({
    queryFn: async () => {
        const response = await tagClient.api.tags.$get();

        if (!response.ok) throw new Error("Could not load tags.");

        return (await response.json()).toSorted((left, right) => left.name.localeCompare(right.name));
    },
    queryKey: queryKeys.tags
});

const firstPageCursor: string | null = null;

type BookmarkListQueryOptions = UndefinedInitialDataInfiniteOptions<
    BookmarkPage,
    Error,
    InfiniteData<BookmarkPage, string | null>,
    readonly ["bookmarks", "list", BookmarkListKeyFilter],
    string | null
>;

const bookmarksInfiniteQuery = ({
    query,
    readingTime,
    scope,
    sortBy,
    tag = ""
}: BookmarkListFilter & { sortBy: SortBy }): BookmarkListQueryOptions => {
    const filter = {
        query,
        readingTime: readingTime ?? null,
        scope,
        sortBy,
        tag
    } as const;

    const queryKey = queryKeys.bookmarkList(filter);

    return infiniteQueryOptions<
        BookmarkPage,
        Error,
        InfiniteData<BookmarkPage, string | null>,
        typeof queryKey,
        string | null
    >({
        gcTime: longCacheTimeMs,
        getNextPageParam: (lastPage) => lastPage.nextCursor,
        initialPageParam: firstPageCursor,
        queryFn: ({ pageParam }) => fetchBookmarks({ ...filter, cursor: pageParam }),
        queryKey
    });
};

const refreshBookmarkList = (
    queryClient: QueryClient,
    filter: BookmarkListFilter & { sortBy: SortBy }
): Promise<InfiniteData<BookmarkPage, string | null>> =>
    queryClient.infiniteQuery({
        ...bookmarksInfiniteQuery(filter),
        pages: 1,
        staleTime: 0
    });

const passkeyList = type({
    createdAt: "string | null",
    id: "string",
    lastUsedAt: "string | null",
    name: "string"
}).array();

type PasskeySummary = (typeof passkeyList.infer)[number];

const fetchPasskeys = (): Promise<Response> => meClient.api.passkeys.$get();

const passkeysQuery = queryOptions({
    queryFn: async (): Promise<PasskeySummary[]> => {
        const response = await fetchPasskeys();

        if (!response.ok) throw new Error("Could not load passkeys.");

        const parsed = passkeyList(await response.json());

        if (parsed instanceof type.errors) throw new Error("Could not load passkeys.");

        return parsed;
    },
    queryKey: queryKeys.passkeys
});

const sessionSummary = type({
    createdAt: "string",
    current: "boolean",
    id: "string",
    ipAddress: "string | null",
    updatedAt: "string",
    userAgent: "string | null"
});

const sessionList = sessionSummary.array();

type SessionSummary = typeof sessionSummary.infer;

const fetchSessions = (): Promise<Response> => meClient.api.sessions.$get();

const sessionsQuery = queryOptions({
    queryFn: async (): Promise<SessionSummary[]> => {
        const response = await fetchSessions();

        if (!response.ok) throw new Error("Could not load sessions.");

        const parsed = sessionList(await response.json());

        if (parsed instanceof type.errors) throw new Error("Could not load sessions.");

        return parsed;
    },
    queryKey: queryKeys.sessions
});

const tokensQuery = queryOptions({
    queryFn: listTokens,
    queryKey: queryKeys.tokens
});

type RelatedBookmarksQueryOptions = UndefinedInitialDataOptions<
    SavedBookmark[],
    Error,
    SavedBookmark[],
    readonly ["bookmarks", "related", string]
>;

const relatedBookmarksQuery = (id: string): RelatedBookmarksQueryOptions =>
    queryOptions<SavedBookmark[], Error, SavedBookmark[], readonly ["bookmarks", "related", string]>({
        queryFn: async (): Promise<SavedBookmark[]> => {
            const response = await bookmarkClient.api.bookmarks[":id"].related.$get(idParam(id));

            return response.ok ? response.json() : [];
        },
        queryKey: queryKeys.relatedBookmarkList(id)
    });

const deletePasskeyRequest = (id: string): Promise<Response> => meClient.api.passkeys[":id"].$delete(idParam(id));

const revokeOtherSessionsRequest = (): Promise<Response> => meClient.api.sessions.others.$delete();

const revokeSessionRequest = (id: string): Promise<Response> => meClient.api.sessions[":id"].$delete(idParam(id));

const prefetchBookmarkList = async ({
    queryClient,
    scope,
    search,
    tag = ""
}: {
    queryClient: QueryClient;
    scope: BookmarkScope;
    search: ListSearch;
    tag?: string;
}): Promise<void> => {
    if (typeof window !== "undefined") return;

    const account = await queryClient.query({ ...accountQuery, staleTime: "static" }).catch(() => null);
    const savedSort = scope === "archived" ? account?.sortByArchived : account?.sortByActive;

    await queryClient
        .infiniteQuery(
            bookmarksInfiniteQuery({
                query: search.q ?? "",
                readingTime: search.readingTime ?? null,
                scope,
                sortBy: savedSort ?? defaultSortBy,
                tag
            })
        )
        .catch(() => null);
};

export {
    accountQuery,
    authStateQuery,
    type AuthState,
    bookmarksInfiniteQuery,
    deletePasskeyRequest,
    passkeysQuery,
    prefetchBookmarkList,
    refreshBookmarkList,
    relatedBookmarksQuery,
    revokeOtherSessionsRequest,
    revokeSessionRequest,
    sessionQuery,
    sessionsQuery,
    type SessionSummary,
    tagsQuery,
    tokensQuery
};
