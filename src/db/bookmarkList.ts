import * as bookmark from "../lib/bookmark";
import { type BookmarkCursorValues, encodeBookmarkCursor } from "../lib/bookmarkCache";
import { type SQL, and, cosineDistance, eq, gte, isNotNull, isNull, lt, not, or, sql } from "drizzle-orm";
import { bookmarkListItemColumns, toSavedBookmark } from "./bookmarkRows";
import { cursorConditions, keywordOrderBy } from "./bookmarkOrder";
import { getBookmarkTags, tagFilterCondition, textSearchCondition } from "./bookmarkTags";
import { bookmarks } from "./schema";
import { db } from "./index";
import { embed } from "../lib/embedding";

const vectorResultLimit = 20;
const lookaheadRows = 1;
const lastRowOffset = -1;
const noRows = 0;

const likePattern = (query: string): string => `%${query.replace(/[\\%_]/gu, "\\$&")}%`;

// 本文がなく読了時間が未計算のアイテムは「5分未満」に含め、より長い範囲には含めない。
const readingTimeCondition = (range: bookmark.ReadingTimeFilter | null): SQL | null => {
    switch (range) {
        case "long":
            return gte(bookmarks.readingTime, bookmark.readingTimeMediumMax);
        case "medium":
            return (
                and(
                    gte(bookmarks.readingTime, bookmark.readingTimeShortMax),
                    lt(bookmarks.readingTime, bookmark.readingTimeMediumMax)
                ) ?? null
            );
        case "short":
            // 比較条件はNULLを一致にしないため、未計算のアイテムは「5分未満」に明示的に含める。
            return or(lt(bookmarks.readingTime, bookmark.readingTimeShortMax), isNull(bookmarks.readingTime)) ?? null;
        case null:
        default:
            return null;
    }
};

interface ListBookmarksFilter extends bookmark.BookmarkListFilter {
    cursor?: BookmarkCursorValues | null;
    limit?: number;
    sortBy?: bookmark.SortBy;
}

const listBookmarks = async (filter: ListBookmarksFilter, userId: string): Promise<bookmark.SavedBookmarkPage> => {
    const { cursor, limit = bookmark.bookmarkPageSize, query, readingTime, scope, sortBy, tag } = filter;

    const sortKey = bookmark.listSortBy(query, sortBy ?? bookmark.defaultSortBy);
    const pattern = query ? likePattern(query) : null;
    const tagCondition = tagFilterCondition(tag ?? "", userId);
    const searchCondition = textSearchCondition(pattern, userId);
    const readingTimeFilter = readingTimeCondition(readingTime ?? null);

    const scopeCondition = scope === "active" ? isNull(bookmarks.archivedAt) : isNotNull(bookmarks.archivedAt);
    const commonConditions = [eq(bookmarks.userId, userId), scopeCondition, tagCondition] as const;
    const timeCondition = readingTimeFilter ? [readingTimeFilter] : [];

    const embeddingRequest = query && !cursor ? embed(query, userId) : Promise.resolve(null);

    const keywordRows = await db
        .select(bookmarkListItemColumns)
        .from(bookmarks)
        .where(
            and(...commonConditions, searchCondition, ...timeCondition, ...cursorConditions(sortKey, cursor ?? null))
        )
        .orderBy(...keywordOrderBy(sortKey))
        .limit(limit + lookaheadRows);

    const pageRows = keywordRows.slice(noRows, limit);
    const lastRow = pageRows.at(lastRowOffset);
    const nextCursor = keywordRows.length > limit && lastRow ? encodeBookmarkCursor(sortKey, lastRow) : null;

    const queryEmbedding = await embeddingRequest;
    const relatedRows = queryEmbedding
        ? await db
              .select(bookmarkListItemColumns)
              .from(bookmarks)
              .where(
                  and(
                      ...commonConditions,
                      isNotNull(bookmarks.embedding),
                      ...timeCondition,
                      ...(searchCondition ? [not(sql`coalesce(${searchCondition}, false)`)] : [])
                  )
              )
              .orderBy(cosineDistance(bookmarks.embedding, queryEmbedding))
              .limit(vectorResultLimit)
        : [];

    const tags = await getBookmarkTags(
        [...pageRows, ...relatedRows].map((row) => row.id),
        userId
    );

    return {
        bookmarks: pageRows.map((row) => toSavedBookmark(row, tags.get(row.id) ?? [])),
        nextCursor,
        related: relatedRows.map((row) => toSavedBookmark(row, tags.get(row.id) ?? []))
    };
};

export { listBookmarks };
