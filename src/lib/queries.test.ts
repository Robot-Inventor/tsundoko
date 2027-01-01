import { afterEach, expect, it, vi } from "vitest";
import { bookmark, page } from "./bookmarkFixture";
import { queryKeys, staleTimeMs } from "./query";
import { QueryClient } from "@tanstack/react-query";
import { refreshBookmarkList } from "./queries";

const serverErrorStatus = 500;
const refreshedPageCount = 1;
const firstPageIndex = 0;

const filter = {
    query: "",
    readingTime: null,
    scope: "active",
    sortBy: "newest",
    tag: ""
} as const;

const existingPages = {
    pageParams: [null, "cursor-1"],
    pages: [page([bookmark("older")], "cursor-1"), page([bookmark("oldest")], null)]
} as const;

const freshBookmark = {
    addedAt: "2024-02-01T00:00:00.000Z",
    description: null,
    faviconUrl: null,
    id: "fresh",
    publishedAt: null,
    readingTime: null,
    siteName: "example.com",
    tags: [],
    thumbnailFit: "center",
    thumbnailUrl: null,
    title: "fresh",
    url: "https://example.com/fresh"
} as const;

const freshPage = {
    bookmarks: [freshBookmark],
    nextCursor: "cursor-2",
    related: []
} as const;

const createClient = (): QueryClient =>
    new QueryClient({
        defaultOptions: {
            queries: {
                retry: false,
                staleTime: staleTimeMs
            }
        }
    });

afterEach(() => {
    vi.unstubAllGlobals();
});

it("replaces cached pages with only a fresh first page", async () => {
    const queryClient = createClient();
    const key = queryKeys.bookmarkList(filter);
    queryClient.setQueryData(key, existingPages);
    vi.stubGlobal("fetch", () => Promise.resolve(new Response(JSON.stringify(freshPage))));

    await refreshBookmarkList(queryClient, filter);

    const refreshed = queryClient.getQueryData<typeof existingPages>(key);
    expect(refreshed?.pages).toHaveLength(refreshedPageCount);
    expect(refreshed?.pages[firstPageIndex]?.bookmarks.map((item) => item.id)).toEqual(["fresh"]);
    expect(refreshed?.pages[firstPageIndex]?.nextCursor).toBe("cursor-2");
    expect(refreshed?.pageParams).toEqual([null]);
});

it("keeps cached pages when refreshing fails", async () => {
    const queryClient = createClient();
    const key = queryKeys.bookmarkList(filter);
    queryClient.setQueryData(key, existingPages);
    vi.stubGlobal("fetch", () => Promise.resolve(new Response(null, { status: serverErrorStatus })));

    await expect(refreshBookmarkList(queryClient, filter)).rejects.toThrow();

    expect(queryClient.getQueryData(key)).toEqual(existingPages);
});
