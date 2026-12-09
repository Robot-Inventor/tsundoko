import { type TestDatabase, containerTimeoutMs, startTestDatabase } from "./testDatabase";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { bookmarks } from "./schema";
import { user } from "./auth-schema";

const userId = "reading-time-backfill-user";

const japaneseChars = 1306;
const englishWords = 238;
const expectedFilledRows = 2;
const japaneseMinutes = 2;
const englishMinutes = 1;
const precalculatedMinutes = 7;
const noRows = 0;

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
        email: "reading-time@example.com",
        id: userId,
        name: "ReadingTime",
        updatedAt: new Date()
    });

    process.env.BETTER_AUTH_SECRET = "test-secret-at-least-thirty-two-characters";
    process.env.BETTER_AUTH_URL = "http://localhost:3300";
    process.env.DATABASE_URL = setup.connectionUri;
    delete process.env.EMBEDDING_API_KEY;

    state.current = setup;

    vi.resetModules();
}, containerTimeoutMs);

afterAll(async () => {
    await getSetup().client.end();
});

describe("reading time backfill", () => {
    beforeAll(async () => {
        await getSetup()
            .database.insert(bookmarks)
            .values([
                {
                    addedAt: new Date("2024-01-01T00:00:00.000Z"),
                    content: "あ".repeat(japaneseChars),
                    siteName: "example.com",
                    title: "japanese",
                    url: "https://example.com/backfill-japanese",
                    userId
                },
                {
                    addedAt: new Date("2024-01-02T00:00:00.000Z"),
                    content: "word ".repeat(englishWords),
                    siteName: "example.com",
                    title: "english",
                    url: "https://example.com/backfill-english",
                    userId
                },
                {
                    addedAt: new Date("2024-01-03T00:00:00.000Z"),
                    content: null,
                    siteName: "example.com",
                    title: "noContent",
                    url: "https://example.com/backfill-no-content",
                    userId
                },
                {
                    addedAt: new Date("2024-01-04T00:00:00.000Z"),
                    content: "既に計算済みの本文。",
                    readingTime: precalculatedMinutes,
                    siteName: "example.com",
                    title: "calculated",
                    url: "https://example.com/backfill-calculated",
                    userId
                }
            ]);
    });

    it("fills only rows that have content but no reading time, and does nothing on the next run", async () => {
        const { backfillReadingTimes } = await import("./backfillReadingTimes");

        expect(await backfillReadingTimes()).toBe(expectedFilledRows);

        const rows = await getSetup().database.select().from(bookmarks);
        const readingTimeByTitle = new Map(rows.map((row) => [row.title, row.readingTime]));

        expect(readingTimeByTitle.get("japanese")).toBe(japaneseMinutes);
        expect(readingTimeByTitle.get("english")).toBe(englishMinutes);
        expect(readingTimeByTitle.get("noContent")).toBeNull();
        expect(readingTimeByTitle.get("calculated")).toBe(precalculatedMinutes);

        expect(await backfillReadingTimes()).toBe(noRows);
    });
});
