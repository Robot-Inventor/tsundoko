import { type SQL, asc, desc, sql } from "drizzle-orm";
import type { BookmarkCursorValues } from "../lib/bookmarkCursor";
import type { SortBy } from "../lib/bookmarkSort";
import { bookmarks } from "./schema";

// A saved sort option applies to the plain list only. Search results keep their relevance order.
// Japanese titles need ICU collation; the addedAt/id tail keeps equal titles in a stable order.
// An undated row counts as the oldest date: first ascending, last descending.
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
        case "titleAsc":
            return [sql`${title} asc`, asc(bookmarks.addedAt), desc(bookmarks.id)];
        case "titleDesc":
            return [sql`${title} desc`, asc(bookmarks.addedAt), desc(bookmarks.id)];
        default:
            return [desc(bookmarks.addedAt), desc(bookmarks.id)];
    }
};

// Dates go to Postgres as ISO strings: a raw `sql` parameter is not run through the column
// encoder, and postgres.js rejects a Date object there.
const addedAtAfter = (cursor: BookmarkCursorValues, ascending: boolean): SQL => {
    const addedAt = cursor.addedAt.toISOString();

    return ascending
        ? sql`(${bookmarks.addedAt} > ${addedAt} OR (${bookmarks.addedAt} = ${addedAt} AND ${bookmarks.id} > ${cursor.id}))`
        : sql`(${bookmarks.addedAt} < ${addedAt} OR (${bookmarks.addedAt} = ${addedAt} AND ${bookmarks.id} < ${cursor.id}))`;
};

// A title sorts by the same ICU collation as the ORDER BY; equal titles fall back to addedAt
// ascending, then id descending, mirroring keywordOrderBy. The comparison uses the same explicit
// collation, so ORDER BY and the keyset test agree on every title.
const titleAfter = (cursor: BookmarkCursorValues, ascending: boolean): SQL => {
    const title = sql`${bookmarks.title} collate "ja-x-icu"`;
    const addedAt = cursor.addedAt.toISOString();
    const tail = sql`(${bookmarks.addedAt} > ${addedAt} OR (${bookmarks.addedAt} = ${addedAt} AND ${bookmarks.id} < ${cursor.id}))`;

    return ascending
        ? sql`(${title} > ${cursor.title} OR (${title} = ${cursor.title} AND ${tail}))`
        : sql`(${title} < ${cursor.title} OR (${title} = ${cursor.title} AND ${tail}))`;
};

// The undated rows sit at one end of a published-date list, so the cursor has to treat the NULL
// group as a position rather than as a value.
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

const afterCursor = (sortBy: SortBy, cursor: BookmarkCursorValues): SQL => {
    switch (sortBy) {
        case "oldest":
            return addedAtAfter(cursor, true);
        case "publishedNewest":
            return publishedAfter(cursor, true);
        case "publishedOldest":
            return publishedAfter(cursor, false);
        case "titleAsc":
            return titleAfter(cursor, true);
        case "titleDesc":
            return titleAfter(cursor, false);
        case "newest":
        default:
            return addedAtAfter(cursor, false);
    }
};

// An empty list leaves the WHERE clause untouched on the first page.
const cursorConditions = (sortBy: SortBy, cursor: BookmarkCursorValues | null): SQL[] =>
    cursor ? [afterCursor(sortBy, cursor)] : [];

export { cursorConditions, keywordOrderBy };
