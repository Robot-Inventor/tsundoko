import { type SQL, asc, desc, sql } from "drizzle-orm";
import type { BookmarkCursorValues } from "../lib/bookmarkCursor";
import type { SortBy } from "../lib/bookmarkSort";
import { bookmarks } from "./schema";

const keywordOrderBy = (sortBy: SortBy): SQL[] => {
    const title = sql`${bookmarks.title} collate "ja-x-icu"`;

    switch (sortBy) {
        case "newest":
            return [desc(bookmarks.addedAt), desc(bookmarks.id)];
        case "oldest":
            return [asc(bookmarks.addedAt), asc(bookmarks.id)];
        case "publishedNewest":
            return [sql`${bookmarks.publishedAt} desc nulls last`, desc(bookmarks.addedAt), desc(bookmarks.id)];
        case "publishedOldest":
            return [sql`${bookmarks.publishedAt} asc nulls first`, desc(bookmarks.addedAt), desc(bookmarks.id)];
        case "readingTimeLongest":
            // 未計算の読了時間は昇順・降順どちらでも常に末尾に置く。
            return [sql`${bookmarks.readingTime} desc nulls last`, desc(bookmarks.addedAt), desc(bookmarks.id)];
        case "readingTimeShortest":
            return [sql`${bookmarks.readingTime} asc nulls last`, desc(bookmarks.addedAt), desc(bookmarks.id)];
        case "titleAsc":
            return [sql`${title} asc`, asc(bookmarks.addedAt), desc(bookmarks.id)];
        case "titleDesc":
            return [sql`${title} desc`, asc(bookmarks.addedAt), desc(bookmarks.id)];
        default:
            return [desc(bookmarks.addedAt), desc(bookmarks.id)];
    }
};

const addedAtAfter = (cursor: BookmarkCursorValues, ascending: boolean): SQL => {
    const addedAt = cursor.addedAt.toISOString();

    return ascending
        ? sql`(${bookmarks.addedAt} > ${addedAt} OR (${bookmarks.addedAt} = ${addedAt} AND ${bookmarks.id} > ${cursor.id}))`
        : sql`(${bookmarks.addedAt} < ${addedAt} OR (${bookmarks.addedAt} = ${addedAt} AND ${bookmarks.id} < ${cursor.id}))`;
};

const titleAfter = (cursor: BookmarkCursorValues, ascending: boolean): SQL => {
    const title = sql`${bookmarks.title} collate "ja-x-icu"`;
    const addedAt = cursor.addedAt.toISOString();
    const tail = sql`(${bookmarks.addedAt} > ${addedAt} OR (${bookmarks.addedAt} = ${addedAt} AND ${bookmarks.id} < ${cursor.id}))`;

    return ascending
        ? sql`(${title} > ${cursor.title} OR (${title} = ${cursor.title} AND ${tail}))`
        : sql`(${title} < ${cursor.title} OR (${title} = ${cursor.title} AND ${tail}))`;
};

const publishedAfter = (cursor: BookmarkCursorValues, newestFirst: boolean): SQL => {
    const tail = addedAtAfter(cursor, false);

    if (cursor.publishedAt === null) {
        return newestFirst
            ? sql`(${bookmarks.publishedAt} IS NULL AND ${tail})`
            : sql`(${bookmarks.publishedAt} IS NOT NULL OR (${bookmarks.publishedAt} IS NULL AND ${tail}))`;
    }

    const publishedAt = cursor.publishedAt.toISOString();

    return newestFirst
        ? sql`(${bookmarks.publishedAt} < ${publishedAt} OR ${bookmarks.publishedAt} IS NULL OR (${bookmarks.publishedAt} = ${publishedAt} AND ${tail}))`
        : sql`(${bookmarks.publishedAt} > ${publishedAt} OR (${bookmarks.publishedAt} = ${publishedAt} AND ${tail}))`;
};

const readingTimeAfter = (cursor: BookmarkCursorValues, longestFirst: boolean): SQL => {
    const tail = addedAtAfter(cursor, false);

    // カーソルが未計算のアイテムを指すなら、その次のページは未計算グループの続きになる。
    if (cursor.readingTime === null) {
        return sql`(${bookmarks.readingTime} IS NULL AND ${tail})`;
    }

    // 未計算の読了時間は常に末尾なので、カーソル以降のページには常に含まれる。
    return longestFirst
        ? sql`(${bookmarks.readingTime} < ${cursor.readingTime} OR ${bookmarks.readingTime} IS NULL OR (${bookmarks.readingTime} = ${cursor.readingTime} AND ${tail}))`
        : sql`(${bookmarks.readingTime} > ${cursor.readingTime} OR ${bookmarks.readingTime} IS NULL OR (${bookmarks.readingTime} = ${cursor.readingTime} AND ${tail}))`;
};

const afterCursor = (sortBy: SortBy, cursor: BookmarkCursorValues): SQL => {
    switch (sortBy) {
        case "oldest":
            return addedAtAfter(cursor, true);
        case "publishedNewest":
            return publishedAfter(cursor, true);
        case "publishedOldest":
            return publishedAfter(cursor, false);
        case "readingTimeLongest":
            return readingTimeAfter(cursor, true);
        case "readingTimeShortest":
            return readingTimeAfter(cursor, false);
        case "titleAsc":
            return titleAfter(cursor, true);
        case "titleDesc":
            return titleAfter(cursor, false);
        case "newest":
        default:
            return addedAtAfter(cursor, false);
    }
};

const cursorConditions = (sortBy: SortBy, cursor: BookmarkCursorValues | null): SQL[] =>
    cursor ? [afterCursor(sortBy, cursor)] : [];

export { cursorConditions, keywordOrderBy };
