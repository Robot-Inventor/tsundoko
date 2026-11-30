import type { SavedBookmark } from "../lib/bookmark";
import { bookmarks } from "./schema";

type BookmarkRow = typeof bookmarks.$inferSelect;

// Client-facing columns: `content` stays search-only and `archivedAt` never leaves the server.
const bookmarkListItemColumns = {
    addedAt: bookmarks.addedAt,
    description: bookmarks.description,
    faviconUrl: bookmarks.faviconUrl,
    id: bookmarks.id,
    publishedAt: bookmarks.publishedAt,
    siteName: bookmarks.siteName,
    thumbnailFit: bookmarks.thumbnailFit,
    thumbnailUrl: bookmarks.thumbnailUrl,
    title: bookmarks.title,
    url: bookmarks.url
} as const;

// `content` and `embedding` are excluded from list reads: they are search-only internals.
type BookmarkListItem = Omit<BookmarkRow, "archivedAt" | "content" | "embedding" | "userId">;

const toSavedBookmark = (row: BookmarkListItem, tagNames: string[]): SavedBookmark => ({
    addedAt: row.addedAt.toISOString(),
    description: row.description,
    faviconUrl: row.faviconUrl,
    id: row.id,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    siteName: row.siteName,
    tags: tagNames,
    thumbnailFit: row.thumbnailFit,
    thumbnailUrl: row.thumbnailUrl,
    title: row.title,
    url: row.url
});

export { type BookmarkListItem, type BookmarkRow, bookmarkListItemColumns, toSavedBookmark };
