import type { SavedBookmark } from "../lib/bookmark";
import { bookmarks } from "./schema";

type BookmarkRow = typeof bookmarks.$inferSelect;

const bookmarkListItemColumns = {
    addedAt: bookmarks.addedAt,
    description: bookmarks.description,
    faviconUrl: bookmarks.faviconUrl,
    id: bookmarks.id,
    publishedAt: bookmarks.publishedAt,
    readingTime: bookmarks.readingTime,
    siteName: bookmarks.siteName,
    thumbnailFit: bookmarks.thumbnailFit,
    thumbnailUrl: bookmarks.thumbnailUrl,
    title: bookmarks.title,
    url: bookmarks.url
} as const;

type BookmarkListItem = Omit<BookmarkRow, "archivedAt" | "content" | "embedding" | "userId">;

const toSavedBookmark = (row: BookmarkListItem, tagNames: string[]): SavedBookmark => ({
    addedAt: row.addedAt.toISOString(),
    description: row.description,
    faviconUrl: row.faviconUrl,
    id: row.id,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    readingTime: row.readingTime,
    siteName: row.siteName,
    tags: tagNames,
    thumbnailFit: row.thumbnailFit,
    thumbnailUrl: row.thumbnailUrl,
    title: row.title,
    url: row.url
});

export { type BookmarkListItem, type BookmarkRow, bookmarkListItemColumns, toSavedBookmark };
