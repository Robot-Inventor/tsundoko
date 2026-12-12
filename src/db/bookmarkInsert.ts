import type { FetchedPreview } from "../lib/bookmarkPreview";
import { normalizeBookmarkUrl } from "../lib/normalizeBookmarkUrl";
import { readingTimeFromContent } from "../lib/readingTime";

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

export { type SaveBookmarkInput, toBookmarkInsert };
