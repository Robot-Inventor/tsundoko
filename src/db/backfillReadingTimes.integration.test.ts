import { beforeAll, expect, it } from "vitest";
import { bookmarks } from "./schema";
import { setupTestDatabase } from "./testDatabase";

const userId = "reading-time-backfill-user";
const japaneseChars = 1306;
const englishWords = 238;
const expectedFilledRows = 2;
const japaneseMinutes = 2;
const englishMinutes = 1;
const precalculatedMinutes = 7;
const noRows = 0;

const getDatabase = setupTestDatabase([userId]);

const fixture = (title: string, addedAt: string, content: string | null): typeof bookmarks.$inferInsert => ({
    addedAt: new Date(addedAt),
    content,
    siteName: "example.com",
    title,
    url: `https://example.com/backfill-${title === "noContent" ? "no-content" : title.toLowerCase()}`,
    userId
});

beforeAll(async () => {
    await getDatabase()
        .insert(bookmarks)
        .values([
            fixture("japanese", "2024-01-01T00:00:00.000Z", "あ".repeat(japaneseChars)),
            fixture("english", "2024-01-02T00:00:00.000Z", "word ".repeat(englishWords)),
            fixture("noContent", "2024-01-03T00:00:00.000Z", null),
            {
                ...fixture("calculated", "2024-01-04T00:00:00.000Z", "既に計算済みの本文。"),
                readingTime: precalculatedMinutes
            }
        ]);
});

it("fills only rows that have content but no reading time, and does nothing on the next run", async () => {
    const { backfillReadingTimes } = await import("./backfill");

    expect(await backfillReadingTimes()).toBe(expectedFilledRows);

    const rows = await getDatabase().select().from(bookmarks);
    const readingTimeByTitle = new Map(rows.map((row) => [row.title, row.readingTime]));

    expect(readingTimeByTitle.get("japanese")).toBe(japaneseMinutes);
    expect(readingTimeByTitle.get("english")).toBe(englishMinutes);
    expect(readingTimeByTitle.get("noContent")).toBeNull();
    expect(readingTimeByTitle.get("calculated")).toBe(precalculatedMinutes);

    expect(await backfillReadingTimes()).toBe(noRows);
});
