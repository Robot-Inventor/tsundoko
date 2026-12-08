// oxlint-disable import/max-dependencies -- Storage, search, tags, and previews legitimately meet here.
import { type BookmarkCursorValues, encodeBookmarkCursor } from "../lib/bookmarkCursor";
import {
    type BookmarkListFilter,
    type ReadingTimeFilter,
    type SavedBookmark,
    type SavedBookmarkPage,
    bookmarkPageSize
} from "../lib/bookmark";
import { type BookmarkListItem, type BookmarkRow, bookmarkListItemColumns, toSavedBookmark } from "./bookmarkListRow";
import { type SQL, and, cosineDistance, eq, gte, isNotNull, isNull, lt, not, or, sql } from "drizzle-orm";
import { type SortBy, defaultSortBy, listSortBy } from "../lib/bookmarkSort";
import { attachTags, getBookmarkTags, tagFilterCondition, textSearchCondition } from "./bookmarkTags";
import { cursorConditions, keywordOrderBy } from "./bookmarkOrder";
import { deleteFavicon, deleteThumbnail } from "../lib/imageCache";
import type { PreviewData } from "../lib/preview";
import type { XPostThumbnail } from "../lib/xPost";
import { applyTagRulesToBookmark } from "./tagRules";
import { bookmarks } from "./schema";
import { db } from "./index";
import { embed } from "../lib/embedding";
import { normalizeBookmarkUrl } from "../lib/normalizeBookmarkUrl";
import { readingTimeFromContent } from "../lib/readingTime";

const bookmarkExists = async (url: string, userId: string): Promise<boolean> => {
    const existing = await db
        .select({ id: bookmarks.id })
        .from(bookmarks)
        .where(and(eq(bookmarks.url, url), eq(bookmarks.userId, userId)));

    return Boolean(existing.length);
};

const likePattern = (query: string): string => `%${query.replace(/[\\%_]/gu, "\\$&")}%`;

const hostnamePattern = (hostname: string): string =>
    `^https?://${hostname.replaceAll(/[.*+?^${}()|[\]\\]/gu, "\\$&")}([/:?#]|$)`;

const vectorResultLimit = 20;

const lookaheadRows = 1;
const lastRowOffset = -1;
const noRows = 0;

// 読了時間フィルターの境界値(分)。「5分未満」「5〜15分」「15分以上」の3つの範囲を作る。
const readingTimeShortMax = 5;
const readingTimeMediumMax = 15;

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

const getBookmarkImageUrls = async (
    id: string,
    userId: string
): Promise<Pick<BookmarkRow, "faviconUrl" | "thumbnailUrl" | "url"> | null> => {
    const [row] = await db
        .select({
            faviconUrl: bookmarks.faviconUrl,
            thumbnailUrl: bookmarks.thumbnailUrl,
            url: bookmarks.url
        })
        .from(bookmarks)
        .where(and(eq(bookmarks.id, id), eq(bookmarks.userId, userId)));

    return row ?? null;
};

interface SaveBookmarkInput {
    preview: PreviewData | null;
    tagNames?: string[];
    url: URL;
    userId: string;
    xPost: XPostThumbnail | null;
}

// oxlint-disable-next-line complexity -- プレビュー値のフォールバック連鎖によるもので、分岐の複雑さではない。
const toBookmarkInsert = ({ preview, url, xPost }: Pick<SaveBookmarkInput, "preview" | "url" | "xPost">) =>
    ({
        content: preview?.content ?? null,
        description: preview?.description ?? null,
        faviconUrl: preview?.faviconUrl ?? null,
        publishedAt: preview?.publishedAt ?? null,
        readingTime: readingTimeFromContent(preview?.content ?? null),
        siteName: xPost?.siteName ?? preview?.siteName ?? url.hostname,
        thumbnailFit: xPost ? "top" : "center",
        thumbnailUrl: preview?.thumbnailUrl ?? null,
        title: xPost?.title ?? preview?.title ?? url.hostname,
        url: normalizeBookmarkUrl(url)
    }) as const;

const saveBookmark = async ({
    preview,
    tagNames = [],
    url,
    userId,
    xPost
}: SaveBookmarkInput): Promise<SavedBookmark | null> => {
    const id = crypto.randomUUID();
    const bookmark = toBookmarkInsert({ preview, url, xPost });

    const saved = await db.transaction(async (tx) => {
        const [row] = await tx
            .insert(bookmarks)
            .values({ ...bookmark, id, userId })
            .onConflictDoNothing({ target: [bookmarks.userId, bookmarks.url] })
            .returning(bookmarkListItemColumns);

        if (!row) {
            return null;
        }

        const names = await attachTags(tx, {
            bookmarkId: row.id,
            names: tagNames,
            userId
        });

        // 手動タグは壊さず、ルールに一致したタグを追記する。
        const automaticNames = await applyTagRulesToBookmark(tx, {
            bookmarkId: row.id,
            content: bookmark.content,
            reservedNames: names,
            title: bookmark.title,
            url: bookmark.url,
            userId
        });

        return {
            names: [...names, ...automaticNames],
            row
        };
    });

    return saved ? toSavedBookmark(saved.row, saved.names) : null;
};

const updateBookmarkEmbedding = async (id: string, embedding: number[], userId: string): Promise<void> => {
    await db
        .update(bookmarks)
        .set({ embedding })
        .where(and(eq(bookmarks.id, id), eq(bookmarks.userId, userId)));
};

const setBookmarkArchived = async (
    id: string,
    archivedAt: Date | null,
    userId: string
): Promise<SavedBookmark | null> => {
    const [row] = await db
        .update(bookmarks)
        .set({ archivedAt })
        .where(and(eq(bookmarks.id, id), eq(bookmarks.userId, userId)))
        .returning(bookmarkListItemColumns);

    if (!row) {
        return null;
    }

    const namesByBookmark = await getBookmarkTags([row.id], userId);

    return toSavedBookmark(row, namesByBookmark.get(row.id) ?? []);
};

const deleteBookmark = async (id: string, userId: string): Promise<boolean> => {
    const [row] = await db
        .delete(bookmarks)
        .where(and(eq(bookmarks.id, id), eq(bookmarks.userId, userId)))
        .returning({ url: bookmarks.url });

    if (!row) {
        return false;
    }

    await deleteThumbnail(id);

    const { hostname } = new URL(row.url);
    const [remaining] = await db
        .select({ id: bookmarks.id })
        .from(bookmarks)
        .where(sql`${bookmarks.url} ~ ${hostnamePattern(hostname)}`)
        // oxlint-disable-next-line no-magic-numbers -- One row is enough to know the site is still in use.
        .limit(1);

    if (!remaining) {
        await deleteFavicon(hostname);
    }

    return true;
};

export {
    bookmarkExists,
    deleteBookmark,
    getBookmarkImageUrls,
    listBookmarks,
    saveBookmark,
    setBookmarkArchived,
    updateBookmarkEmbedding
};
