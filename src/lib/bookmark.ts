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

const maxBookmarkTitleLength = 512;
const maxSearchQueryLength = 512;

type BookmarkScope = "active" | "archived";

const readingTimeValues = ["long", "medium", "short"] as const;

type ReadingTimeFilter = (typeof readingTimeValues)[number];

const readingTimeShortMax = 5;
const readingTimeMediumMax = 15;

const readingTimeRange = (minutes: number | null): ReadingTimeFilter => {
    if (minutes === null || minutes < readingTimeShortMax) return "short";

    return minutes < readingTimeMediumMax ? "medium" : "long";
};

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
    maxBookmarkPageSize,
    maxBookmarkTitleLength,
    maxSearchQueryLength,
    readingTimeMediumMax,
    readingTimeValues,
    readingTimeRange,
    readingTimeShortMax
};
