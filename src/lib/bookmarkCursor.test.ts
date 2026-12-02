import { decodeBookmarkCursor, encodeBookmarkCursor } from "./bookmarkCursor";
import { describe, expect, it } from "vitest";

const row = {
    addedAt: new Date("2024-01-02T03:04:05.000Z"),
    id: "0f0c4ac0-6a4b-4c1f-9a3e-2f5c7d8e9b10",
    publishedAt: new Date("2023-12-31T00:00:00.000Z"),
    readingTime: 7,
    title: "ページ"
} as const;

describe("bookmark cursor", () => {
    it("round-trips the keys the sort needs", () => {
        expect(decodeBookmarkCursor("newest", encodeBookmarkCursor("newest", row))).toEqual({
            addedAt: row.addedAt,
            id: row.id,
            publishedAt: null,
            readingTime: null,
            title: ""
        });

        expect(decodeBookmarkCursor("publishedOldest", encodeBookmarkCursor("publishedOldest", row))).toEqual({
            addedAt: row.addedAt,
            id: row.id,
            publishedAt: row.publishedAt,
            readingTime: null,
            title: ""
        });

        expect(decodeBookmarkCursor("readingTimeShortest", encodeBookmarkCursor("readingTimeShortest", row))).toEqual({
            addedAt: row.addedAt,
            id: row.id,
            publishedAt: null,
            readingTime: row.readingTime,
            title: ""
        });

        expect(decodeBookmarkCursor("titleDesc", encodeBookmarkCursor("titleDesc", row))).toEqual({
            addedAt: row.addedAt,
            id: row.id,
            publishedAt: null,
            readingTime: null,
            title: row.title
        });

        const untimed = {
            ...row,
            readingTime: null
        } as const;

        expect(decodeBookmarkCursor("readingTimeLongest", encodeBookmarkCursor("readingTimeLongest", untimed))).toEqual(
            {
                addedAt: untimed.addedAt,
                id: untimed.id,
                publishedAt: null,
                readingTime: null,
                title: ""
            }
        );
    });

    it("rejects a cursor that another sort cannot use", () => {
        const titleCursor = encodeBookmarkCursor("titleAsc", row);
        const readingTimeCursor = encodeBookmarkCursor("readingTimeShortest", row);

        expect(decodeBookmarkCursor("readingTimeShortest", titleCursor)).toBeNull();

        expect(decodeBookmarkCursor("titleAsc", readingTimeCursor)).toBeNull();

        expect(decodeBookmarkCursor("newest", "not-a-cursor")).toBeNull();
    });
});
