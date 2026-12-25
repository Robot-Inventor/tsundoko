import { type SQL, and, eq } from "drizzle-orm";
import { attachTags, getBookmarkTags } from "./bookmarkTags";
import { bookmarkListItemColumns, toSavedBookmark } from "./bookmarkRows";
import { bookmarkTags, bookmarks } from "./schema";
import { embed, embeddingInput } from "../lib/embedding";
import type { SavedBookmark } from "../lib/bookmark";
import { db } from "./index";
import { tagNameKey } from "../lib/tags";

interface UpdateBookmarkInput {
    id: string;
    tags: string[];
    title: string;
    userId: string;
}

const owned = (id: string, userId: string): SQL | undefined => and(eq(bookmarks.id, id), eq(bookmarks.userId, userId));

const updateBookmark = async ({ id, tags, title, userId }: UpdateBookmarkInput): Promise<SavedBookmark | null> => {
    const [existing] = await db
        .select({
            ...bookmarkListItemColumns,
            content: bookmarks.content
        })
        .from(bookmarks)
        .where(owned(id, userId));

    if (!existing) return null;

    if (existing.title === title) {
        const storedTags = (await getBookmarkTags([id], userId)).get(id) ?? [];
        const keys = new Set(storedTags.map(tagNameKey));

        if (tags.length === storedTags.length && tags.every((name) => keys.has(tagNameKey(name)))) {
            return toSavedBookmark(existing, storedTags);
        }
    }

    const embedding = await embed(embeddingInput({ ...existing, tags, title }), userId);

    return db.transaction(async (tx) => {
        const changes: { embedding?: number[]; title: string } = {
            title
        };

        if (embedding) {
            changes.embedding = embedding;
        }

        const [row] = await tx
            .update(bookmarks)
            .set(changes)
            .where(owned(id, userId))
            .returning(bookmarkListItemColumns);

        if (!row) return null;

        await tx.delete(bookmarkTags).where(eq(bookmarkTags.bookmarkId, id));

        const names = await attachTags(tx, { bookmarkId: id, names: tags, userId });

        return toSavedBookmark(row, names);
    });
};

export { updateBookmark };
