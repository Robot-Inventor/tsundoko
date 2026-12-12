import type { Bookmark, BookmarkPage } from "./bookmark";

const bookmark = (id: string, addedAt = "2024-01-01"): Bookmark => ({
    addedAt: new Date(addedAt),
    description: null,
    faviconUrl: null,
    id,
    publishedAt: null,
    readingTime: null,
    siteName: "example.com",
    tags: [],
    thumbnailFit: "center",
    thumbnailUrl: null,
    title: id,
    url: `https://example.com/${id}`
});

const page = (bookmarks: Bookmark[], nextCursor: string | null = null, related: Bookmark[] = []): BookmarkPage => ({
    bookmarks,
    nextCursor,
    related
});

export { bookmark, page };
