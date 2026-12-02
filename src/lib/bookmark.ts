import { httpStatus } from "./httpStatus";

interface BookmarkPreview {
    description: string | null;
    faviconUrl: string | null;
    siteName: string;
    thumbnailUrl: string | null;
    title: string;
    url: string;
}

interface SavedBookmark extends BookmarkPreview {
    addedAt: string;
    id: string;
    publishedAt: string | null;
    readingTime: number | null;
    tags: string[];
    thumbnailFit: "top" | "center";
}

interface Bookmark extends Omit<SavedBookmark, "addedAt" | "publishedAt"> {
    addedAt: Date;
    publishedAt: Date | null;
}

interface SavedBookmarkPage {
    bookmarks: SavedBookmark[];
    nextCursor: string | null;
    related: SavedBookmark[];
}

interface BookmarkPage {
    bookmarks: Bookmark[];
    nextCursor: string | null;
    related: Bookmark[];
}

const bookmarkPageSize = 30;
const maxBookmarkPageSize = 100;

type BookmarkScope = "active" | "archived";

// 読了時間の範囲フィルター。境界値(5分/15分)はサーバー側の条件と共有する。
type ReadingTimeFilter = "long" | "medium" | "short";

interface BookmarkListFilter {
    query: string;
    readingTime?: ReadingTimeFilter | null;
    scope: BookmarkScope;
    tag?: string;
}

export {
    type Bookmark,
    type BookmarkListFilter,
    type BookmarkPage,
    type BookmarkPreview,
    type BookmarkScope,
    type ReadingTimeFilter,
    type SavedBookmark,
    type SavedBookmarkPage,
    bookmarkPageSize,
    httpStatus,
    maxBookmarkPageSize
};
