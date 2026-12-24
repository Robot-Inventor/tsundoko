import {
    type Bookmark,
    type BookmarkPage,
    type SortBy,
    compareBySortBy,
    insertBySortBy,
    sortByValues
} from "./bookmark";
import type { InfiniteData } from "@tanstack/react-query";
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

type BookmarkListData = InfiniteData<BookmarkPage, string | null>;

const noPage = -1;
const lastRowOffset = -1;
const noDifference = 0;

const uniqueBookmarks = (pages: readonly BookmarkPage[]): Bookmark[] => {
    const unique = new Map<string, Bookmark>();

    for (const page of pages) {
        for (const bookmark of [...page.bookmarks, ...page.related]) {
            if (!unique.has(bookmark.id)) {
                unique.set(bookmark.id, bookmark);
            }
        }
    }

    return [...unique.values()];
};

const removeBookmarkFromPages = (pages: readonly BookmarkPage[], id: string): BookmarkPage[] =>
    pages.map((page) => ({
        ...page,
        bookmarks: page.bookmarks.filter((bookmark) => bookmark.id !== id),
        related: page.related.filter((bookmark) => bookmark.id !== id)
    }));

const insertBookmarkIntoPages = (
    pages: readonly BookmarkPage[],
    bookmark: Bookmark,
    sortBy: SortBy
): BookmarkPage[] => {
    const target = pages.findIndex((page) => {
        const last = page.bookmarks.at(lastRowOffset);

        return !last || compareBySortBy(bookmark, last, sortBy) < noDifference;
    });

    const index = target === noPage ? pages.length + lastRowOffset : target;

    return pages.map((page, pageIndex) =>
        pageIndex === index
            ? {
                  ...page,
                  bookmarks: insertBySortBy(page.bookmarks, bookmark, sortBy)
              }
            : page
    );
};

export {
    type BookmarkCursorValues,
    type BookmarkListData,
    decodeBookmarkCursor,
    encodeBookmarkCursor,
    insertBookmarkIntoPages,
    removeBookmarkFromPages,
    uniqueBookmarks
};
