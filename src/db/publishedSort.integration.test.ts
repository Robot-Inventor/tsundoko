import { type SortBy, defaultSortBy } from "../lib/bookmark";
import { beforeAll, expect, it } from "vitest";
import { bookmarks } from "./schema";
import { setupTestDatabase } from "./testDatabase";

const userId = "published-sort-user";
const defaultOrder = ["sameDate", "undated", "middle", "alpha", "zebra"] as const;

const getDatabase = setupTestDatabase([userId]);

const sortBookmark = (
    title: string,
    addedAt: string,
    publishedAt: string | null
): Omit<typeof bookmarks.$inferInsert, "id"> => ({
    addedAt: new Date(addedAt),
    publishedAt: publishedAt ? new Date(publishedAt) : null,
    siteName: "example.com",
    title,
    url: `https://example.com/sort-${title}`,
    userId
});

const sortedTitles = async (sortBy: SortBy, query = ""): Promise<string[]> => {
    const { listBookmarks } = await import("./bookmarks");
    const listed = (await listBookmarks({ query, scope: "active", sortBy }, userId)).bookmarks;

    return listed.map((bookmark) => bookmark.title);
};

beforeAll(async () => {
    await getDatabase()
        .insert(bookmarks)
        .values([
            sortBookmark("zebra", "2024-01-01", "2024-03-01"),
            sortBookmark("alpha", "2024-02-01", "2024-02-01"),
            sortBookmark("middle", "2024-03-01", "2024-01-01"),
            sortBookmark("undated", "2024-04-01", null),
            sortBookmark("sameDate", "2024-05-01", "2024-02-01")
        ]);
});

it("orders the list by every sort option", async () => {
    expect(await sortedTitles("newest")).toEqual(["sameDate", "undated", "middle", "alpha", "zebra"]);
    expect(await sortedTitles("oldest")).toEqual(["zebra", "alpha", "middle", "undated", "sameDate"]);
    expect(await sortedTitles("titleAsc")).toEqual(["alpha", "middle", "sameDate", "undated", "zebra"]);
    expect(await sortedTitles("titleDesc")).toEqual(["zebra", "undated", "sameDate", "middle", "alpha"]);
});

it("treats an undated bookmark as the oldest one and breaks ties by added date", async () => {
    expect(await sortedTitles("publishedNewest")).toEqual(["zebra", "sameDate", "alpha", "middle", "undated"]);
    expect(await sortedTitles("publishedOldest")).toEqual(["undated", "middle", "sameDate", "alpha", "zebra"]);
});

it("keeps search results in the default relevance order", async () => {
    expect(await sortedTitles("titleAsc", "example.com")).toEqual(defaultOrder);
    expect(await sortedTitles(defaultSortBy)).toEqual(defaultOrder);
});
