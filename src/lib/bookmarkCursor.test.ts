import { type BookmarkCursorValues, decodeBookmarkCursor, encodeBookmarkCursor } from "./bookmarkCache";
import { expect, it } from "vitest";

const row = {
    addedAt: new Date("2024-01-02T03:04:05.000Z"),
    id: "0f0c4ac0-6a4b-4c1f-9a3e-2f5c7d8e9b10",
    publishedAt: new Date("2023-12-31T00:00:00.000Z"),
    readingTime: 7,
    title: "ページ"
} as const;

const baseCursor = {
    addedAt: row.addedAt,
    id: row.id,
    publishedAt: null,
    readingTime: null,
    title: ""
} as const;

const withPatch = <T extends object>(base: T, patch: Partial<T>): T => ({ ...base, ...patch });
const cursor = (overrides: Partial<BookmarkCursorValues>): BookmarkCursorValues => ({ ...baseCursor, ...overrides });
const untimed = withPatch<BookmarkCursorValues>(row, { readingTime: null });

it.each([
    ["newest", row, baseCursor],
    ["publishedOldest", row, cursor({ publishedAt: row.publishedAt })],
    ["readingTimeShortest", row, cursor({ readingTime: row.readingTime })],
    ["titleDesc", row, cursor({ title: row.title })],
    ["readingTimeLongest", untimed, baseCursor]
] as const)("bookmark cursor round-trips %s keys the sort needs", (sort, source, expected) => {
    expect(decodeBookmarkCursor(sort, encodeBookmarkCursor(sort, source))).toEqual(expected);
});

it("bookmark cursor rejects a cursor that another sort cannot use", () => {
    const titleCursor = encodeBookmarkCursor("titleAsc", row);
    const readingTimeCursor = encodeBookmarkCursor("readingTimeShortest", row);

    expect([
        decodeBookmarkCursor("readingTimeShortest", titleCursor),
        decodeBookmarkCursor("titleAsc", readingTimeCursor),
        decodeBookmarkCursor("newest", "not-a-cursor")
    ]).toEqual([null, null, null]);
});
