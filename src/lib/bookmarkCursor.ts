import { type SortBy, sortByValues } from "./bookmarkSort";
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
    sortBy: type.enumerated(...sortByValues),
    "title?": "string"
});

const extraField = {
    newest: null,
    oldest: null,
    publishedNewest: "publishedAt",
    publishedOldest: "publishedAt",
    readingTimeLongest: "readingTime",
    readingTimeShortest: "readingTime",
    titleAsc: "title",
    titleDesc: "title"
} as const satisfies Record<SortBy, keyof BookmarkCursorValues | null>;

const encodeBookmarkCursor = (sortBy: SortBy, row: BookmarkCursorValues): string => {
    const field = extraField[sortBy];
    const payload = {
        addedAt: row.addedAt,
        id: row.id,
        sortBy,
        ...(field && {
            [field]: row[field]
        })
    } as const;

    return Buffer.from(JSON.stringify(payload)).toString("base64url");
};

const decodeCursorPayload = type("string")
    .pipe((encoded) => Buffer.from(encoded, "base64url").toString("utf8"))
    .to("string.json.parse")
    .to(cursorSchema);

const decodeBookmarkCursor = (sortBy: SortBy, raw: string): BookmarkCursorValues | null => {
    const parsed = decodeCursorPayload(raw);

    if (parsed instanceof type.errors || parsed.sortBy !== sortBy) {
        return null;
    }

    const field = extraField[sortBy];

    if (field && !(field in parsed)) {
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
