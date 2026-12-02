import type { SortBy } from "./bookmarkSort";
import { type } from "arktype";

interface BookmarkCursorValues {
    addedAt: Date;
    id: string;
    publishedAt: Date | null;
    readingTime: number | null;
    title: string;
}

const cursorSchema = type({
    addedAt: "string.date.parse",
    id: "string.uuid",
    "publishedAt?": "string.date.parse | null",
    "readingTime?": "number.integer | null",
    sortBy: "string",
    "title?": "string"
});

const sortsByPublishedAt = (sortBy: SortBy): boolean => sortBy === "publishedNewest" || sortBy === "publishedOldest";

const sortsByReadingTime = (sortBy: SortBy): boolean =>
    sortBy === "readingTimeLongest" || sortBy === "readingTimeShortest";

const sortsByTitle = (sortBy: SortBy): boolean => sortBy === "titleAsc" || sortBy === "titleDesc";

const cursorPayload = (sortBy: SortBy, row: BookmarkCursorValues): Record<string, unknown> => {
    const base = {
        addedAt: row.addedAt.toISOString(),
        id: row.id,
        sortBy
    } as const;

    if (sortsByPublishedAt(sortBy)) {
        return {
            ...base,
            publishedAt: row.publishedAt?.toISOString() ?? null
        };
    }

    if (sortsByReadingTime(sortBy)) {
        return {
            ...base,
            readingTime: row.readingTime
        };
    }

    if (sortsByTitle(sortBy)) {
        return {
            ...base,
            title: row.title
        };
    }

    return base;
};

const encodeBookmarkCursor = (sortBy: SortBy, row: BookmarkCursorValues): string =>
    Buffer.from(JSON.stringify(cursorPayload(sortBy, row)), "utf8").toString("base64url");

const parseCursorPayload = (raw: string): unknown => {
    try {
        return JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    } catch {
        return null;
    }
};

const decodeBookmarkCursor = (sortBy: SortBy, raw: string): BookmarkCursorValues | null => {
    const parsed = cursorSchema(parseCursorPayload(raw));

    if (parsed instanceof type.errors) {
        return null;
    }

    if (parsed.sortBy !== sortBy) {
        return null;
    }

    if (sortsByPublishedAt(sortBy) && !("publishedAt" in parsed)) {
        return null;
    }

    if (sortsByReadingTime(sortBy) && !("readingTime" in parsed)) {
        return null;
    }

    if (sortsByTitle(sortBy) && !("title" in parsed)) {
        return null;
    }

    return {
        addedAt: parsed.addedAt,
        id: parsed.id,
        publishedAt: parsed.publishedAt ?? null,
        readingTime: parsed.readingTime ?? null,
        title: parsed.title ?? ""
    };
};

export { type BookmarkCursorValues, decodeBookmarkCursor, encodeBookmarkCursor };
