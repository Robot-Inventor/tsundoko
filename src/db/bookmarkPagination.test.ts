import { type BookmarkCursorValues, decodeBookmarkCursor } from "../lib/bookmarkCursor";
import { type SortBy, sortByValues } from "../lib/bookmarkSort";
import { type TestDatabase, containerTimeoutMs, startTestDatabase } from "./testDatabase";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { BookmarkListFilter } from "../lib/bookmark";
import { bookmarks } from "./schema";
import { eq } from "drizzle-orm";
import { user } from "./auth-schema";

const pagerUserId = "user-pager";
const bookmarkCount = 23;
const pageSize = 7;
const titlePrefix = "ページ";
const undatedEvery = 3;
const undatedRemainder = 0;
const titleNumberWidth = 2;
// Several rows share a timestamp and a title so the id tie-break and equal-title paths run too.
const timestampTieSize = 4;
const publishedTieSize = 2;
const millisecondsPerDay = 86_400_000;
const addedAtBase = Date.parse("2024-06-01T00:00:00.000Z");
const publishedAtBase = Date.parse("2024-01-01T00:00:00.000Z");

const state: { current?: TestDatabase } = {};

const getSetup = (): TestDatabase => {
    if (!state.current) {
        throw new Error("テスト用データベースが起動していません。");
    }

    return state.current;
};

beforeAll(async () => {
    const setup = await startTestDatabase();

    await setup.database.insert(user).values({
        createdAt: new Date(),
        email: "pager@example.com",
        id: pagerUserId,
        name: "Pager",
        updatedAt: new Date()
    });

    process.env.BETTER_AUTH_SECRET = "test-secret-at-least-thirty-two-characters";
    process.env.BETTER_AUTH_URL = "http://localhost:3300";
    process.env.DATABASE_URL = setup.connectionUri;
    delete process.env.EMBEDDING_API_KEY;
    process.env.ENABLE_SIGNUP = "false";

    state.current = setup;

    vi.resetModules();
}, containerTimeoutMs);

afterAll(async () => {
    await getSetup().client.end();
});

const walkPages = async (filter: BookmarkListFilter, sortBy: SortBy): Promise<string[]> => {
    const { listBookmarks } = await import("./bookmarks");
    const collected: string[] = [];
    let cursor: BookmarkCursorValues | null = null;

    do {
        // oxlint-disable-next-line no-await-in-loop -- Each cursor comes from the previous page.
        const page = await listBookmarks({ ...filter, cursor, limit: pageSize, sortBy }, pagerUserId);
        collected.push(...page.bookmarks.map((bookmark) => bookmark.id));
        cursor = page.nextCursor ? decodeBookmarkCursor(sortBy, page.nextCursor) : null;
    } while (cursor);

    return collected;
};

const listedIds = async (filter: BookmarkListFilter & { limit: number; sortBy?: SortBy }): Promise<string[]> => {
    const { listBookmarks } = await import("./bookmarks");

    return (await listBookmarks(filter, pagerUserId)).bookmarks.map((bookmark) => bookmark.id);
};

describe("bookmark pagination", () => {
    beforeAll(async () => {
        const { saveBookmark } = await import("./bookmarks");
        const { database } = getSetup();

        await Promise.all(
            [...Array(bookmarkCount).keys()].map(async (index) => {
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

                if (!saved) {
                    throw new Error("Bookmark was not saved.");
                }

                // Explicit timestamps make ties and the undated group deterministic.
                await database
                    .update(bookmarks)
                    .set({
                        addedAt: new Date(addedAtBase + Math.floor(index / timestampTieSize) * millisecondsPerDay)
                    })
                    .where(eq(bookmarks.id, saved.id));
            })
        );
    });

    it("walks each sort order without gaps or duplicates", async () => {
        await Promise.all(
            sortByValues.map(async (sortBy) => {
                const expected = await listedIds({
                    limit: bookmarkCount,
                    query: "",
                    scope: "active",
                    sortBy
                });

                expect(await walkPages({ query: "", scope: "active" }, sortBy)).toEqual(expected);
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
});
