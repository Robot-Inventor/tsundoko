import { decodeBookmarkCursor, encodeBookmarkCursor } from "./bookmarkCursor";
import { describe, expect, it } from "vitest";

const row = {
    addedAt: new Date("2024-01-02T03:04:05.000Z"),
    id: "0f0c4ac0-6a4b-4c1f-9a3e-2f5c7d8e9b10",
    publishedAt: new Date("2023-12-31T00:00:00.000Z"),
    title: "ページ"
} as const;

describe("bookmark cursor", () => {
    it("round-trips the keys the sort needs", () => {
        expect(decodeBookmarkCursor("newest", encodeBookmarkCursor("newest", row))).toEqual({
            addedAt: row.addedAt,
            id: row.id,
            publishedAt: null,
            title: ""
        });

        expect(decodeBookmarkCursor("publishedOldest", encodeBookmarkCursor("publishedOldest", row))).toEqual({
            addedAt: row.addedAt,
            id: row.id,
            publishedAt: row.publishedAt,
            title: ""
        });

        expect(decodeBookmarkCursor("titleDesc", encodeBookmarkCursor("titleDesc", row))).toEqual({
            addedAt: row.addedAt,
            id: row.id,
            publishedAt: null,
            title: row.title
        });
    });

    it("rejects a cursor that another sort cannot use", () => {
        const dateCursor = encodeBookmarkCursor("newest", row);
        const titleCursor = encodeBookmarkCursor("titleAsc", row);

        expect(decodeBookmarkCursor("oldest", dateCursor)).toBeNull();

        expect(decodeBookmarkCursor("titleAsc", dateCursor)).toBeNull();

        expect(decodeBookmarkCursor("publishedNewest", titleCursor)).toBeNull();

        expect(decodeBookmarkCursor("newest", "not-a-cursor")).toBeNull();
    });
});
