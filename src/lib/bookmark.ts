import { httpStatus } from "./httpStatus";

interface BookmarkPreview {
    description: string | null;
    faviconUrl: string | null;
    siteName: string;
    thumbnailUrl: string | null;
    title: string;
    url: string;
}

// The client payload carries no server-internal file path; the card works from the thumbnailFit flag.
interface SavedBookmark extends BookmarkPreview {
    addedAt: string;
    id: string;
    // Null when the page did not expose a usable publication date.
    publishedAt: string | null;
    tags: string[];
    // "top" for rendered X posts: tall screenshots are cropped from the top in the card.
    thumbnailFit: "top" | "center";
}

interface Bookmark extends Omit<SavedBookmark, "addedAt" | "publishedAt"> {
    addedAt: Date;
    publishedAt: Date | null;
}

interface SavedBookmarkPage {
    bookmarks: SavedBookmark[];
    nextCursor: string | null;
    // Semantic matches that are not keyword hits, only on the first page.
    related: SavedBookmark[];
}

interface BookmarkPage {
    bookmarks: Bookmark[];
    nextCursor: string | null;
    related: Bookmark[];
}

// One request fills the desktop grid and still fits the mobile first view. The client also uses it
// to keep optimistic cache updates page-shaped.
const bookmarkPageSize = 30;
const maxBookmarkPageSize = 100;

type BookmarkScope = "active" | "archived";

interface BookmarkListFilter {
    query: string;
    scope: BookmarkScope;
    tag?: string;
}

// Re-exported so bookmark modules can use shared status codes without adding another import dependency.
export {
    type Bookmark,
    type BookmarkListFilter,
    type BookmarkPage,
    type BookmarkPreview,
    type BookmarkScope,
    type SavedBookmark,
    type SavedBookmarkPage,
    bookmarkPageSize,
    httpStatus,
    maxBookmarkPageSize
};
