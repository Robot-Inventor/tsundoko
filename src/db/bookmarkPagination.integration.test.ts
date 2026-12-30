import { type BookmarkCursorValues, decodeBookmarkCursor } from "../lib/bookmarkCache";
import { type BookmarkListFilter, type SortBy, listSortBy, sortByValues } from "../lib/bookmark";
import { beforeAll, expect, it } from "vitest";
import { bookmarks } from "./schema";
import { eq } from "drizzle-orm";
import { setupTestDatabase } from "./testDatabase";

const pagerUserId = "user-pager";
const bookmarkCount = 23;
const pageSize = 7;
const titlePrefix = "ページ";
const undatedEvery = 3;
const undatedRemainder = 0;
const titleNumberWidth = 2;
const timestampTieSize = 4;
const publishedTieSize = 2;
const millisecondsPerDay = 86_400_000;
const addedAtBase = Date.parse("2024-06-01T00:00:00.000Z");
const publishedAtBase = Date.parse("2024-01-01T00:00:00.000Z");
const sharedTitleCount = 10;
const sharedTitle = "Shared title";
const totalBookmarkCount = bookmarkCount + sharedTitleCount;
const activeFilter = {
    query: "",
    scope: "active"
} as const;

const getDatabase = setupTestDatabase([pagerUserId]);

const walkPages = async (filter: BookmarkListFilter, sortBy: SortBy): Promise<string[]> => {
    const { listBookmarks } = await import("./bookmarks");
    const collected: string[] = [];
    let cursor: BookmarkCursorValues | null = null;

    do {
        // oxlint-disable-next-line no-await-in-loop -- Each cursor comes from the previous page.
        const page = await listBookmarks({ ...filter, cursor, limit: pageSize, sortBy }, pagerUserId);
        collected.push(...page.bookmarks.map((bookmark) => bookmark.id));
        cursor = page.nextCursor ? decodeBookmarkCursor(listSortBy(filter.query, sortBy), page.nextCursor) : null;
    } while (cursor);

    return collected;
};

const listedIds = async (filter: BookmarkListFilter & { limit: number; sortBy?: SortBy }): Promise<string[]> => {
    const { listBookmarks } = await import("./bookmarks");

    return (await listBookmarks(filter, pagerUserId)).bookmarks.map((bookmark) => bookmark.id);
};

const seedBookmark = async (index: number): Promise<void> => {
    const { saveBookmark } = await import("./bookmarks");
    const saved = await saveBookmark({
        preview: {
            content: null,
            description: null,
            faviconUrl: null,
            publishedAt:
                index % undatedEvery === undatedRemainder
                    ? null
                    : new Date(publishedAtBase + Math.floor(index / publishedTieSize) * millisecondsPerDay),
            siteName: "Example",
            thumbnailUrl: null,
            title: `${titlePrefix} ${String(Math.floor(index / timestampTieSize)).padStart(titleNumberWidth, "0")}`
        },
        url: new URL(`https://example.com/pagination/${String(index)}`),
        userId: pagerUserId,
        xPost: null
    });

    if (!saved) throw new Error("Bookmark was not saved.");

    await getDatabase()
        .update(bookmarks)
        .set({
            addedAt: new Date(addedAtBase + Math.floor(index / timestampTieSize) * millisecondsPerDay)
        })
        .where(eq(bookmarks.id, saved.id));
};

const seedSharedTitleBookmark = async (index: number): Promise<void> => {
    const { saveBookmark } = await import("./bookmarks");
    const saved = await saveBookmark({
        preview: {
            content: null,
            description: null,
            faviconUrl: null,
            publishedAt: null,
            siteName: "Example",
            thumbnailUrl: null,
            title: sharedTitle
        },
        url: new URL(`https://example.com/shared-title/${String(index)}`),
        userId: pagerUserId,
        xPost: null
    });

    if (!saved) throw new Error("Bookmark was not saved.");

    await getDatabase()
        .update(bookmarks)
        .set({
            addedAt: new Date(addedAtBase + index * millisecondsPerDay)
        })
        .where(eq(bookmarks.id, saved.id));
};

beforeAll(async () => {
    await Promise.all([...Array(bookmarkCount).keys()].map((index) => seedBookmark(index)));

    await Promise.all([...Array(sharedTitleCount).keys()].map((index) => seedSharedTitleBookmark(index)));
});

it("walks each sort order without gaps or duplicates", async () => {
    await Promise.all(
        sortByValues.map(async (sortBy) => {
            const expected = await listedIds({ ...activeFilter, limit: totalBookmarkCount, sortBy });

            expect(await walkPages(activeFilter, sortBy)).toEqual(expected);
        })
    );
});

it("pages keyword search results with a cursor", async () => {
    const filter = {
        query: titlePrefix,
        scope: "active"
    } as const;

    const expected = await listedIds({ ...filter, limit: bookmarkCount });

    expect(await walkPages(filter, "newest")).toEqual(expected);
});

it("keeps every bookmark when pagination splits equal titles", async () => {
    const filter = {
        query: sharedTitle,
        scope: "active"
    } as const;

    const expectedAsc = await listedIds({ ...filter, limit: sharedTitleCount, sortBy: "titleAsc" });

    expect(await walkPages(filter, "titleAsc")).toEqual(expectedAsc);

    const expectedDesc = await listedIds({ ...filter, limit: sharedTitleCount, sortBy: "titleDesc" });

    expect(await walkPages(filter, "titleDesc")).toEqual(expectedDesc);
});
