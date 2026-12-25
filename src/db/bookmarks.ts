import * as bookmarkRows from "./bookmarkRows";
import { type SQL, and, eq, isNull, sql } from "drizzle-orm";
import { attachTags, getBookmarkTags } from "./bookmarkTags";
import { deleteFavicon, deleteThumbnail } from "../lib/imageCache";
import type { SavedBookmark } from "../lib/bookmark";
import { applyTagRulesToBookmark as applyRules } from "./tagRules";
import { bookmarks } from "./schema";
import { db } from "./index";
import { listBookmarks } from "./bookmarkList";

const noMatches = 0;
const existenceCheckLimit = 1;

const owned = (id: string, userId: string): SQL | undefined => and(eq(bookmarks.id, id), eq(bookmarks.userId, userId));

const bookmarkExists = async (url: string, userId: string): Promise<boolean> =>
    (await db.$count(bookmarks, and(eq(bookmarks.url, url), eq(bookmarks.userId, userId)))) > noMatches;

const hostnamePattern = (hostname: string): string =>
    `^https?://${hostname.replaceAll(/[.*+?^${}()|[\]\\]/gu, "\\$&")}([/:?#]|$)`;

const getBookmarkImageUrls = async (
    id: string,
    userId: string
): Promise<Pick<bookmarkRows.BookmarkRow, "faviconUrl" | "thumbnailUrl" | "url"> | null> => {
    const [row] = await db
        .select({
            faviconUrl: bookmarks.faviconUrl,
            thumbnailUrl: bookmarks.thumbnailUrl,
            url: bookmarks.url
        })
        .from(bookmarks)
        .where(owned(id, userId));

    return row ?? null;
};

const saveBookmark = (input: bookmarkRows.SaveBookmarkInput): Promise<SavedBookmark | null> =>
    db.transaction(async (tx) => {
        const { preview, tagNames = [], url: targetUrl, userId, xPost } = input;
        const id = crypto.randomUUID();
        const bookmark = bookmarkRows.toBookmarkInsert({ preview, url: targetUrl, xPost });

        const [row] = await tx
            .insert(bookmarks)
            .values({ ...bookmark, id, userId })
            .onConflictDoNothing({ target: [bookmarks.userId, bookmarks.url] })
            .returning(bookmarkRows.bookmarkListItemColumns);

        if (!row) return null;

        const names = await attachTags(tx, { bookmarkId: row.id, names: tagNames, userId });

        // 手動タグは壊さず、ルールに一致したタグを追記する。
        const { content, title, url } = bookmark;
        const automaticNames = await applyRules(tx, {
            bookmarkId: row.id,
            content,
            reservedNames: names,
            title,
            url,
            userId
        });

        return bookmarkRows.toSavedBookmark(row, [...names, ...automaticNames]);
    });

const updateBookmarkEmbedding = async (id: string, embedding: number[], userId: string): Promise<void> => {
    await db
        .update(bookmarks)
        .set({ embedding })
        .where(and(owned(id, userId), isNull(bookmarks.embedding)));
};

const setBookmarkArchived = async (id: string, date: Date | null, userId: string): Promise<SavedBookmark | null> => {
    const [row] = await db
        .update(bookmarks)
        .set({ archivedAt: date })
        .where(owned(id, userId))
        .returning(bookmarkRows.bookmarkListItemColumns);

    if (!row) return null;

    const tags = await getBookmarkTags([row.id], userId);

    return bookmarkRows.toSavedBookmark(row, tags.get(row.id) ?? []);
};

const deleteBookmark = async (id: string, userId: string): Promise<boolean> => {
    const [row] = await db.delete(bookmarks).where(owned(id, userId)).returning({ url: bookmarks.url });

    if (!row) return false;

    await deleteThumbnail(id);

    const { hostname } = new URL(row.url);
    const [remaining] = await db
        .select({ id: bookmarks.id })
        .from(bookmarks)
        .where(sql`${bookmarks.url} ~ ${hostnamePattern(hostname)}`)
        .limit(existenceCheckLimit);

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
