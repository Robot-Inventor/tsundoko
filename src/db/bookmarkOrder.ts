import { type SQL, asc, desc, sql } from "drizzle-orm";
import type { BookmarkCursorValues } from "../lib/bookmarkCache";
import type { SortBy } from "../lib/bookmark";
import { bookmarks } from "./schema";

const titleColumn = sql`${bookmarks.title} collate "ja-x-icu"`;

const keywordOrders: Record<SortBy, SQL[]> = {
    newest: [desc(bookmarks.addedAt), desc(bookmarks.id)],
    oldest: [asc(bookmarks.addedAt), asc(bookmarks.id)],
    publishedNewest: [sql`${bookmarks.publishedAt} desc nulls last`, desc(bookmarks.addedAt), desc(bookmarks.id)],
    publishedOldest: [sql`${bookmarks.publishedAt} asc nulls first`, desc(bookmarks.addedAt), desc(bookmarks.id)],
    readingTimeLongest: [sql`${bookmarks.readingTime} desc nulls last`, desc(bookmarks.addedAt), desc(bookmarks.id)],
    readingTimeShortest: [sql`${bookmarks.readingTime} asc nulls last`, desc(bookmarks.addedAt), desc(bookmarks.id)],
    titleAsc: [sql`${titleColumn} asc`, asc(bookmarks.addedAt), desc(bookmarks.id)],
    titleDesc: [sql`${titleColumn} desc`, asc(bookmarks.addedAt), desc(bookmarks.id)]
};

const keywordOrderBy = (sortBy: SortBy): SQL[] =>
    Object.hasOwn(keywordOrders, sortBy) ? keywordOrders[sortBy] : keywordOrders.newest;

const addedAtAfter = (cursor: BookmarkCursorValues, ascending: boolean): SQL => {
    const addedAt = cursor.addedAt.toISOString();
    const comparison = ascending ? sql`>` : sql`<`;

    return sql`(${bookmarks.addedAt} ${comparison} ${addedAt} OR (${bookmarks.addedAt} = ${addedAt} AND ${bookmarks.id} ${comparison} ${cursor.id}))`;
};

const titleAfter = (cursor: BookmarkCursorValues, ascending: boolean): SQL => {
    const addedAt = cursor.addedAt.toISOString();
    const tail = sql`(${bookmarks.addedAt} > ${addedAt} OR (${bookmarks.addedAt} = ${addedAt} AND ${bookmarks.id} < ${cursor.id}))`;
    const comparison = ascending ? sql`>` : sql`<`;

    return sql`(${titleColumn} ${comparison} ${cursor.title} OR (${titleColumn} = ${cursor.title} AND ${tail}))`;
};

const publishedAfter = (cursor: BookmarkCursorValues, newestFirst: boolean): SQL => {
    const tail = addedAtAfter(cursor, false);

    if (cursor.publishedAt === null) {
        return newestFirst
            ? sql`(${bookmarks.publishedAt} IS NULL AND ${tail})`
            : sql`(${bookmarks.publishedAt} IS NOT NULL OR (${bookmarks.publishedAt} IS NULL AND ${tail}))`;
    }

    const publishedAt = cursor.publishedAt.toISOString();
    const comparison = newestFirst ? sql`<` : sql`>`;
    const nullClause = newestFirst ? sql` OR ${bookmarks.publishedAt} IS NULL` : sql``;

    return sql`(${bookmarks.publishedAt} ${comparison} ${publishedAt}${nullClause} OR (${bookmarks.publishedAt} = ${publishedAt} AND ${tail}))`;
};

const readingTimeAfter = (cursor: BookmarkCursorValues, longestFirst: boolean): SQL => {
    const tail = addedAtAfter(cursor, false);

    if (cursor.readingTime === null) return sql`(${bookmarks.readingTime} IS NULL AND ${tail})`;

    const comparison = longestFirst ? sql`<` : sql`>`;

    return sql`(${bookmarks.readingTime} ${comparison} ${cursor.readingTime} OR ${bookmarks.readingTime} IS NULL OR (${bookmarks.readingTime} = ${cursor.readingTime} AND ${tail}))`;
};

const cursorMatchers = {
    newest: (cursor: BookmarkCursorValues): SQL => addedAtAfter(cursor, false),
    oldest: (cursor: BookmarkCursorValues): SQL => addedAtAfter(cursor, true),
    publishedNewest: (cursor: BookmarkCursorValues): SQL => publishedAfter(cursor, true),
    publishedOldest: (cursor: BookmarkCursorValues): SQL => publishedAfter(cursor, false),
    readingTimeLongest: (cursor: BookmarkCursorValues): SQL => readingTimeAfter(cursor, true),
    readingTimeShortest: (cursor: BookmarkCursorValues): SQL => readingTimeAfter(cursor, false),
    titleAsc: (cursor: BookmarkCursorValues): SQL => titleAfter(cursor, true),
    titleDesc: (cursor: BookmarkCursorValues): SQL => titleAfter(cursor, false)
} as const satisfies Record<SortBy, (cursor: BookmarkCursorValues) => SQL>;

const cursorConditions = (sortBy: SortBy, cursor: BookmarkCursorValues | null): SQL[] => {
    if (!cursor) return [];

    const matcher = Object.hasOwn(cursorMatchers, sortBy) ? cursorMatchers[sortBy] : cursorMatchers.newest;

    return [matcher(cursor)];
};

export { cursorConditions, keywordOrderBy };
