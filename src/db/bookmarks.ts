import { type BookmarkRow, bookmarkListItemColumns, toSavedBookmark } from "./bookmarkListRow";
import { type SaveBookmarkInput, toBookmarkInsert } from "./bookmarkInsert";
import { and, eq, isNull, sql } from "drizzle-orm";
import { attachTags, getBookmarkTags } from "./bookmarkTags";
import { deleteFavicon, deleteThumbnail } from "../lib/imageCache";
import type { SavedBookmark } from "../lib/bookmark";
import { applyTagRulesToBookmark } from "./tagRules";
import { bookmarks } from "./schema";
import { db } from "./index";
import { listBookmarks } from "./bookmarkList";

const noMatches = 0;

const bookmarkExists = async (url: string, userId: string): Promise<boolean> =>
    (await db.$count(bookmarks, and(eq(bookmarks.url, url), eq(bookmarks.userId, userId)))) > noMatches;

const hostnamePattern = (hostname: string): string =>
    `^https?://${hostname.replaceAll(/[.*+?^${}()|[\]\\]/gu, "\\$&")}([/:?#]|$)`;

const existenceCheckLimit = 1;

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

const getBookmarkMetadata = async (id: string, userId: string): Promise<SavedBookmark | null> => {
    const [row] = await db
        .select(bookmarkListItemColumns)
        .from(bookmarks)
        .where(and(eq(bookmarks.id, id), eq(bookmarks.userId, userId)));

    if (!row) {
        return null;
    }

    const tagsByBookmark = await getBookmarkTags([row.id], userId);

    return toSavedBookmark(row, tagsByBookmark.get(row.id) ?? []);
};

const getBookmarkWithContent = async (
    id: string,
    userId: string
): Promise<(SavedBookmark & { content: string | null }) | null> => {
    const [row] = await db
        .select({
            ...bookmarkListItemColumns,
            content: bookmarks.content
        })
        .from(bookmarks)
        .where(and(eq(bookmarks.id, id), eq(bookmarks.userId, userId)));

    if (!row) {
        return null;
    }

    const tagsByBookmark = await getBookmarkTags([row.id], userId);

    return {
        ...toSavedBookmark(row, tagsByBookmark.get(row.id) ?? []),
        content: row.content
    };
};

const updateBookmarkEmbedding = async (id: string, embedding: number[], userId: string): Promise<void> => {
    await db
        .update(bookmarks)
        .set({ embedding })
        .where(and(eq(bookmarks.id, id), eq(bookmarks.userId, userId), isNull(bookmarks.embedding)));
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
    getBookmarkMetadata,
    getBookmarkWithContent,
    listBookmarks,
    saveBookmark,
    setBookmarkArchived,
    updateBookmarkEmbedding
};
