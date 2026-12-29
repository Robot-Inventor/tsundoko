import { type SQL, and, cosineDistance, eq, isNotNull, isNull, ne } from "drizzle-orm";
import { bookmarkListItemColumns, toSavedBookmark } from "./bookmarkRows";
import type { SavedBookmark } from "../lib/bookmark";
import { bookmarks } from "./schema";
import { db } from "./index";
import { getBookmarkTags } from "./bookmarkTags";

const owned = (id: string, userId: string): SQL | undefined => and(eq(bookmarks.id, id), eq(bookmarks.userId, userId));

const getBookmarkMetadata = async (id: string, userId: string): Promise<SavedBookmark | null> => {
    const [row] = await db.select(bookmarkListItemColumns).from(bookmarks).where(owned(id, userId));

    if (!row) return null;

    const tags = (await getBookmarkTags([row.id], userId)).get(row.id) ?? [];

    return toSavedBookmark(row, tags);
};

const getBookmarkWithContent = async (
    id: string,
    userId: string
): Promise<(SavedBookmark & { archived: boolean; content: string | null }) | null> => {
    const [row] = await db
        .select({
            ...bookmarkListItemColumns,
            archivedAt: bookmarks.archivedAt,
            content: bookmarks.content
        })
        .from(bookmarks)
        .where(owned(id, userId));

    if (!row) return null;

    const tags = (await getBookmarkTags([row.id], userId)).get(row.id) ?? [];

    return {
        ...toSavedBookmark(row, tags),
        archived: row.archivedAt !== null,
        content: row.content
    };
};

const relatedArticleLimit = 5;

const getRelatedBookmarks = async (id: string, userId: string): Promise<SavedBookmark[] | null> => {
    const [anchor] = await db.select({ embedding: bookmarks.embedding }).from(bookmarks).where(owned(id, userId));

    if (!anchor) return null;

    if (!anchor.embedding) return [];

    const rows = await db
        .select(bookmarkListItemColumns)
        .from(bookmarks)
        .where(
            and(
                eq(bookmarks.userId, userId),
                isNull(bookmarks.archivedAt),
                isNotNull(bookmarks.embedding),
                ne(bookmarks.id, id)
            )
        )
        .orderBy(cosineDistance(bookmarks.embedding, anchor.embedding))
        .limit(relatedArticleLimit);

    const tags = await getBookmarkTags(
        rows.map((row) => row.id),
        userId
    );

    return rows.map((row) => toSavedBookmark(row, tags.get(row.id) ?? []));
};

export { getBookmarkMetadata, getBookmarkWithContent, getRelatedBookmarks };
