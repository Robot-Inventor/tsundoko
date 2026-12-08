import type { PreviewData } from "../lib/preview";
import type { XPostThumbnail } from "../lib/xPost";
import { normalizeBookmarkUrl } from "../lib/normalizeBookmarkUrl";
import { readingTimeFromContent } from "../lib/readingTime";

interface SaveBookmarkInput {
    preview: PreviewData | null;
    tagNames?: string[];
    url: URL;
    userId: string;
    xPost: XPostThumbnail | null;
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

const toBookmarkInsert = ({
    preview,
    url,
    xPost
}: Pick<SaveBookmarkInput, "preview" | "url" | "xPost">): BookmarkInsertValues => {
    const previewFields: Partial<PreviewData> = preview ?? {};
    const xPostFields: Partial<XPostThumbnail> = xPost ?? {};
    const content = previewFields.content ?? null;

    return {
        content,
        description: previewFields.description ?? null,
        faviconUrl: previewFields.faviconUrl ?? null,
        publishedAt: previewFields.publishedAt ?? null,
        readingTime: readingTimeFromContent(content),
        siteName: xPostFields.siteName ?? previewFields.siteName ?? url.hostname,
        thumbnailFit: xPost ? "top" : "center",
        thumbnailUrl: previewFields.thumbnailUrl ?? null,
        title: xPostFields.title ?? previewFields.title ?? url.hostname,
        url: normalizeBookmarkUrl(url)
    } as const;
};

export { type SaveBookmarkInput, toBookmarkInsert };
