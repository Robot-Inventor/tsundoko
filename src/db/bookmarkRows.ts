import type { FetchedPreview } from "../lib/bookmarkPreview";
import type { SavedBookmark } from "../lib/bookmark";
import { bookmarks } from "./schema";
import { normalizeBookmarkUrl } from "../lib/ingestCore";
import { readingTimeFromContent } from "../lib/articleContent";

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

interface SaveBookmarkInput extends FetchedPreview {
    tagNames?: string[];
    userId: string;
}

interface BookmarkInsertValues {
    content: string | null;
    description: string | null;
    faviconUrl: string | null;
    publishedAt: Date | null;
    readingTime: number | null;
    siteName: string;
    thumbnailFit: "top" | "center";
    thumbnailUrl: string | null;
    title: string;
    url: string;
}

const toBookmarkInsert = ({ preview, url, xPost }: FetchedPreview): BookmarkInsertValues => {
    const content = preview?.content ?? null;

    return {
        content,
        description: preview?.description ?? null,
        faviconUrl: preview?.faviconUrl ?? null,
        publishedAt: preview?.publishedAt ?? null,
        readingTime: readingTimeFromContent(content),
        siteName: xPost?.siteName ?? preview?.siteName ?? url.hostname,
        thumbnailFit: xPost ? "top" : "center",
        thumbnailUrl: preview?.thumbnailUrl ?? null,
        title: xPost?.title ?? preview?.title ?? url.hostname,
        url: normalizeBookmarkUrl(url)
    };
};

export { bookmarkListItemColumns, type BookmarkRow, type SaveBookmarkInput, toBookmarkInsert, toSavedBookmark };
