import type { SortBy } from "./bookmarkSort";
import { type } from "arktype";

// A cursor carries the sort that produced it plus the sort keys of the last row on the page. The
// next page starts after that tuple, so concurrent inserts and deletes neither duplicate nor skip.
interface BookmarkCursorValues {
    addedAt: Date;
    id: string;
    publishedAt: Date | null;
    title: string;
}

const cursorSchema = type({
    addedAt: "string.date.parse",
    id: "string.uuid",
    "publishedAt?": "string.date.parse | null",
    sortBy: "string",
    "title?": "string"
});

const sortsByPublishedAt = (sortBy: SortBy): boolean => sortBy === "publishedNewest" || sortBy === "publishedOldest";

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

// A damaged or hand-written cursor must not silently fall back to the first page, so the caller
// turns null into a 400 response.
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

    // A cursor is only meaningful for the sort that produced it, even when two sorts share keys.
    if (parsed.sortBy !== sortBy) {
        return null;
    }

    // The sort decides which keys are mandatory; a cursor from another sort cannot drive the query.
    if (sortsByPublishedAt(sortBy) && !("publishedAt" in parsed)) {
        return null;
    }

    if (sortsByTitle(sortBy) && !("title" in parsed)) {
        return null;
    }

    return {
        addedAt: parsed.addedAt,
        id: parsed.id,
        publishedAt: parsed.publishedAt ?? null,
        title: parsed.title ?? ""
    };
};

export { type BookmarkCursorValues, decodeBookmarkCursor, encodeBookmarkCursor };
