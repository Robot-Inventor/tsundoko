import { bookmark, page } from "./bookmarkFixture";
import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { loadReaderNeighbors } from "./readerNeighbors";
import { queryKeys } from "./queryKeys";

const filter = {
    query: "",
    readingTime: null,
    scope: "active",
    sortBy: "newest",
    tag: ""
} as const;

const key = queryKeys.bookmarkList(filter);
const first = bookmark("a");
const second = bookmark("b");
const third = bookmark("c");
const lookupBudget = 5;
const singleCall = 1;

describe("loadReaderNeighbors", () => {
    it.each([
        ["a", null, "b"],
        ["b", "a", "c"],
        ["c", "b", null],
        ["missing", null, null]
    ] as const)("finds neighbors of %s in cached results including related articles", async (id, prev, next) => {
        const queryClient = new QueryClient();
        queryClient.setQueryData(key, { pageParams: [null], pages: [page([first, second], null, [third])] });

        await expect(loadReaderNeighbors({ filter, id, queryClient })).resolves.toEqual({ next, prev });
    });

    it("loads the next neighbor and caches its page for the list", async () => {
        const queryClient = new QueryClient();
        const initial = page([first, second], "cursor-1");
        const following = page([third]);
        const cursors: Array<string | null> = [];
        queryClient.setQueryData(key, { pageParams: [null], pages: [initial] });

        const neighbors = await loadReaderNeighbors({
            fetchPage: ({ cursor }) => {
                cursors.push(cursor);

                return Promise.resolve(following);
            },
            filter,
            id: "b",
            queryClient
        });

        expect(neighbors).toEqual({ next: "c", prev: "a" });
        expect(cursors).toEqual(["cursor-1"]);
        expect(queryClient.getQueryData(key)).toEqual({ pageParams: [null, "cursor-1"], pages: [initial, following] });
    });

    it("starts at the first page without a cached list", async () => {
        const cursors: Array<string | null> = [];
        const neighbors = await loadReaderNeighbors({
            fetchPage: ({ cursor }) => {
                cursors.push(cursor);

                return Promise.resolve(page([first, second]));
            },
            filter,
            id: "b",
            queryClient: new QueryClient()
        });

        expect(neighbors).toEqual({ next: null, prev: "a" });
        expect(cursors).toEqual([null]);
    });

    it("stops looking for a missing article after five pages", async () => {
        let calls = 0;
        const neighbors = await loadReaderNeighbors({
            fetchPage: () => {
                calls += singleCall;

                return Promise.resolve(page([], `cursor-${String(calls)}`));
            },
            filter,
            id: "missing",
            queryClient: new QueryClient()
        });

        expect(neighbors).toEqual({ next: null, prev: null });
        expect(calls).toBe(lookupBudget);
    });
});
