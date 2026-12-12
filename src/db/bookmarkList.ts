import { type BookmarkCursorValues, encodeBookmarkCursor } from "../lib/bookmarkCursor";
import {
    type BookmarkListFilter,
    type ReadingTimeFilter,
    type SavedBookmarkPage,
    bookmarkPageSize,
    readingTimeMediumMax,
    readingTimeShortMax
} from "../lib/bookmark";
import { type BookmarkListItem, bookmarkListItemColumns, toSavedBookmark } from "./bookmarkListRow";
import { type SQL, and, cosineDistance, eq, gte, isNotNull, isNull, lt, not, or, sql } from "drizzle-orm";
import { type SortBy, defaultSortBy, listSortBy } from "../lib/bookmarkSort";
import { cursorConditions, keywordOrderBy } from "./bookmarkOrder";
import { getBookmarkTags, tagFilterCondition, textSearchCondition } from "./bookmarkTags";
import { bookmarks } from "./schema";
import { db } from "./index";
import { embed } from "../lib/embedding";

const likePattern = (query: string): string => `%${query.replace(/[\\%_]/gu, "\\$&")}%`;

const vectorResultLimit = 20;

const lookaheadRows = 1;
const lastRowOffset = -1;
const noRows = 0;

// 本文がなく読了時間が未計算のアイテムは「5分未満」に含め、より長い範囲には含めない。
const readingTimeCondition = (range: ReadingTimeFilter | null): SQL | null => {
    switch (range) {
        case "long":
            return gte(bookmarks.readingTime, readingTimeMediumMax);
        case "medium":
            return (
                and(gte(bookmarks.readingTime, readingTimeShortMax), lt(bookmarks.readingTime, readingTimeMediumMax)) ??
                null
            );
        case "short":
            // 比較条件はNULLを一致にしないため、未計算のアイテムは「5分未満」に明示的に含める。
            return or(lt(bookmarks.readingTime, readingTimeShortMax), isNull(bookmarks.readingTime)) ?? null;
        case null:
        default:
            return null;
    }
};

interface ListBookmarksFilter extends BookmarkListFilter {
    cursor?: BookmarkCursorValues | null;
    limit?: number;
    sortBy?: SortBy;
}

const listBookmarks = async (
    {
        cursor = null,
        limit = bookmarkPageSize,
        query,
        readingTime,
        scope,
        sortBy = defaultSortBy,
        tag = ""
    }: ListBookmarksFilter,
    userId: string
): Promise<SavedBookmarkPage> => {
    const effectiveSortBy = listSortBy(query, sortBy);
    const pattern = query ? likePattern(query) : null;
    const tagCondition = tagFilterCondition(tag, userId);
    const searchCondition = textSearchCondition(pattern, userId);
    const readingTimeFilter = readingTimeCondition(readingTime ?? null);

    const scopeCondition = scope === "active" ? isNull(bookmarks.archivedAt) : isNotNull(bookmarks.archivedAt);

    const embeddingRequest = query && !cursor ? embed(query, userId) : Promise.resolve(null);

    const keywordRows = await db
        .select(bookmarkListItemColumns)
        .from(bookmarks)
        .where(
            and(
                eq(bookmarks.userId, userId),
                searchCondition,
                scopeCondition,
                tagCondition,
                ...(readingTimeFilter ? [readingTimeFilter] : []),
                ...cursorConditions(effectiveSortBy, cursor)
            )
        )
        .orderBy(...keywordOrderBy(effectiveSortBy))
        .limit(limit + lookaheadRows);

    const pageRows = keywordRows.slice(noRows, limit);
    const lastRow = pageRows.at(lastRowOffset);
    const nextCursor = keywordRows.length > limit && lastRow ? encodeBookmarkCursor(effectiveSortBy, lastRow) : null;

    const queryEmbedding = await embeddingRequest;
    let relatedRows: BookmarkListItem[] = [];

    if (queryEmbedding) {
        const vectorRows = await db
            .select(bookmarkListItemColumns)
            .from(bookmarks)
            .where(
                and(
                    eq(bookmarks.userId, userId),
                    scopeCondition,
                    tagCondition,
                    isNotNull(bookmarks.embedding),
                    ...(readingTimeFilter ? [readingTimeFilter] : []),
                    ...(searchCondition ? [not(sql`coalesce(${searchCondition}, false)`)] : [])
                )
            )
            .orderBy(cosineDistance(bookmarks.embedding, queryEmbedding))
            .limit(vectorResultLimit);

        relatedRows = vectorRows;
    }

    const tagsByBookmark = await getBookmarkTags(
        [...pageRows, ...relatedRows].map((row) => row.id),
        userId
    );

    return {
        bookmarks: pageRows.map((row) => toSavedBookmark(row, tagsByBookmark.get(row.id) ?? [])),
        nextCursor,
        related: relatedRows.map((row) => toSavedBookmark(row, tagsByBookmark.get(row.id) ?? []))
    };
};

export { listBookmarks };
