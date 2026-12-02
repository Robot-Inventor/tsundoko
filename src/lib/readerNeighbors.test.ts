import type { Bookmark, BookmarkPage } from "./bookmark";
import { beforeEach, describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { loadReaderNeighbors } from "./readerNeighbors";
import { queryKeys } from "./queryKeys";

// The lookup budget lives in the module under test; the test states its own expectation so a
// silent budget change fails here instead of paging forever against the server.
const lookupBudget = 5;
const firstPageIndex = 0;
const singleCall = 1;

interface ListFilter {
    query: string;
    readingTime: "long" | "medium" | "short" | null;
    scope: "active";
    sortBy: "newest";
    tag: string;
}

const filter: ListFilter = {
    query: "",
    readingTime: null,
    scope: "active",
    sortBy: "newest",
    tag: ""
};

const bookmark = (id: string): Bookmark => ({
    addedAt: new Date("2026-01-01T00:00:00Z"),
    description: null,
    faviconUrl: null,
    id,
    publishedAt: null,
    readingTime: null,
    siteName: "example",
    tags: [],
    thumbnailFit: "center",
    thumbnailUrl: null,
    title: id,
    url: `https://example.com/${id}`
});

const page = (ids: string[], nextCursor: string | null, related: string[] = []): BookmarkPage => ({
    bookmarks: ids.map(bookmark),
    nextCursor,
    related: related.map(bookmark)
});

const seededData = (pages: BookmarkPage[]): { pageParams: Array<string | null>; pages: BookmarkPage[] } => ({
    pageParams: pages.map((current, index) => (index === firstPageIndex ? null : `cursor-${String(index)}`)),
    pages
});

const nextPage = (ids: string[], nextCursor: string | null): BookmarkPage => page(ids, nextCursor);

const fetchPageReturning =
    (returned: BookmarkPage): (() => Promise<BookmarkPage>) =>
    () =>
        Promise.resolve(returned);

// oxlint-disable-next-line max-lines-per-function -- One describe groups the lookup cases; splitting them would obscure the budget story.
describe("loadReaderNeighbors", () => {
    let queryClient = new QueryClient();

    beforeEach(() => {
        queryClient = new QueryClient();
    });

    it("reads both neighbors from the cached list pages", async () => {
        queryClient.setQueryData(queryKeys.bookmarkList(filter), seededData([page(["a", "b", "c"], null)]));

        await expect(loadReaderNeighbors({ filter, id: "b", queryClient })).resolves.toEqual({
            next: "c",
            prev: "a"
        });
    });

    it("stops at the ends of the list", async () => {
        queryClient.setQueryData(queryKeys.bookmarkList(filter), seededData([page(["a", "b"], null)]));

        await expect(loadReaderNeighbors({ filter, id: "a", queryClient })).resolves.toEqual({
            next: "b",
            prev: null
        });

        await expect(loadReaderNeighbors({ filter, id: "b", queryClient })).resolves.toEqual({
            next: null,
            prev: "a"
        });
    });

    it("counts related items as part of the list order", async () => {
        queryClient.setQueryData(queryKeys.bookmarkList(filter), seededData([page(["a"], null, ["b"])]));

        await expect(loadReaderNeighbors({ filter, id: "b", queryClient })).resolves.toEqual({
            next: null,
            prev: "a"
        });
    });

    it("returns no neighbors for an article the list does not contain", async () => {
        queryClient.setQueryData(queryKeys.bookmarkList(filter), seededData([page(["a", "b"], null)]));

        await expect(loadReaderNeighbors({ filter, id: "missing", queryClient })).resolves.toEqual({
            next: null,
            prev: null
        });
    });

    it("fetches the next page when the neighbor sits past the fetched range", async () => {
        const fetchedCursors: Array<string | null> = [];
        queryClient.setQueryData(queryKeys.bookmarkList(filter), seededData([page(["a", "b"], "cursor-1")]));

        const neighbors = await loadReaderNeighbors({
            fetchPage: ({ cursor }) => {
                fetchedCursors.push(cursor);

                return Promise.resolve(nextPage(["c", "d"], null));
            },
            filter,
            id: "b",
            queryClient
        });

        expect(neighbors).toEqual({ next: "c", prev: "a" });
        expect(fetchedCursors).toEqual(["cursor-1"]);
    });

    it("writes fetched pages back so the list itself picks them up", async () => {
        queryClient.setQueryData(queryKeys.bookmarkList(filter), seededData([page(["a", "b"], "cursor-1")]));

        await loadReaderNeighbors({
            fetchPage: fetchPageReturning(nextPage(["c", "d"], null)),
            filter,
            id: "b",
            queryClient
        });

        expect(queryClient.getQueryData(queryKeys.bookmarkList(filter))).toEqual(
            seededData([page(["a", "b"], "cursor-1"), nextPage(["c", "d"], null)])
        );
    });

    it("fetches from the first page when no list is cached", async () => {
        const fetchedCursors: Array<string | null> = [];

        await expect(
            loadReaderNeighbors({
                fetchPage: ({ cursor }) => {
                    fetchedCursors.push(cursor);

                    return cursor === null
                        ? Promise.resolve(page(["a", "b", "x"], null))
                        : Promise.resolve(page([], null));
                },
                filter,
                id: "x",
                queryClient
            })
        ).resolves.toEqual({ next: null, prev: "b" });

        expect(fetchedCursors).toEqual([null]);
    });

    it("gives up after the lookup budget when the article never appears", async () => {
        let calls = 0;

        await expect(
            loadReaderNeighbors({
                fetchPage: () => {
                    calls += singleCall;

                    return Promise.resolve(nextPage([], `cursor-${String(calls)}`));
                },
                filter,
                id: "missing",
                queryClient
            })
        ).resolves.toEqual({ next: null, prev: null });

        expect(calls).toBe(lookupBudget);
    });
});
