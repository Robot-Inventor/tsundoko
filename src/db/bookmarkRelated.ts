import { and, cosineDistance, eq, isNotNull, isNull, ne } from "drizzle-orm";
import { bookmarkListItemColumns, toSavedBookmark } from "./bookmarkListRow";
import type { SavedBookmark } from "../lib/bookmark";
import { bookmarks } from "./schema";
import { db } from "./index";
import { getBookmarkTags } from "./bookmarkTags";

// The reader shows a short list, and similarity decays fast past the closest few articles.
const relatedArticleLimit = 5;

// The anchor's stored vector drives the query, so no embedding request happens at read time and
// rows without one cannot anchor a list.
// Null means the anchor bookmark itself does not exist, so the API can answer 404.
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

    // Same scoping as the list paths: only the user's own active bookmarks with a vector can
    // appear, and the anchor is excluded by id.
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
