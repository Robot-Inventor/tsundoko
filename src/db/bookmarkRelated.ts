import { and, cosineDistance, eq, isNotNull, isNull, ne } from "drizzle-orm";
import { bookmarkListItemColumns, toSavedBookmark } from "./bookmarkListRow";
import type { SavedBookmark } from "../lib/bookmark";
import { bookmarks } from "./schema";
import { db } from "./index";
import { getBookmarkTags } from "./bookmarkTags";

const relatedArticleLimit = 5;

const getRelatedBookmarks = async (id: string, userId: string): Promise<SavedBookmark[] | null> => {
    const [anchor] = await db
        .select({ embedding: bookmarks.embedding })
        .from(bookmarks)
        .where(and(eq(bookmarks.id, id), eq(bookmarks.userId, userId)));

    if (!anchor) {
        return null;
    }

    if (!anchor.embedding) {
        return [];
    }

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

    const tagsByBookmark = await getBookmarkTags(
        rows.map((row) => row.id),
        userId
    );

    return rows.map((row) => toSavedBookmark(row, tagsByBookmark.get(row.id) ?? []));
};

export { getRelatedBookmarks };
