import type { BookmarkPreview } from "./bookmark";
import { extractArticleContent } from "./articleContent";
import { extractPublishedDate } from "./publishedDate";
import { fetchHtmlPage } from "./fetchHtmlPage";
import { isXPostUrl } from "./embedUrl";
import ogs from "open-graph-scraper";
import { parseImageUrl } from "./bookmarkUrl";

const maxDescriptionLength = 1000;
const maxSiteNameLength = 150;
const maxTitleLength = 300;
const textStart = 0;

const cleanText = (value: string | undefined, length: number): string | null => {
    const trimmed = value?.trim();

    return trimmed ? trimmed.slice(textStart, length) : null;
};

const imageUrl = (value: string | undefined, pageUrl: URL): string | null => {
    if (!value?.trim()) {
        return null;
    }

    try {
        const url = parseImageUrl(new URL(value, pageUrl).href);

        return url?.protocol === "https:" ? url.href : null;
    } catch {
        return null;
    }
};

type PreviewData = Omit<BookmarkPreview, "url"> & {
    content: string | null;
    publishedAt?: Date | null;
};

interface FetchedPage {
    pageUrl: URL;
    preview: PreviewData;
}

const getPreview = async (url: URL): Promise<FetchedPage> => {
    const { html, pageUrl } = await fetchHtmlPage(url);

    const { result } = await ogs({ html, onlyGetOpenGraphInfo: ["image"] });

    return {
        pageUrl,
        preview: {
            content: isXPostUrl(url.href) ? null : await extractArticleContent(html),
            description:
                cleanText(result.ogDescription, maxDescriptionLength) ??
                cleanText(result.twitterDescription, maxDescriptionLength),
            faviconUrl: imageUrl(result.favicon, pageUrl),
            publishedAt: extractPublishedDate(result),
            siteName: cleanText(result.ogSiteName, maxSiteNameLength) ?? pageUrl.hostname,
            thumbnailUrl:
                imageUrl(result.ogImage?.[0]?.url, pageUrl) ?? imageUrl(result.twitterImage?.[0]?.url, pageUrl),
            title:
                cleanText(result.ogTitle, maxTitleLength) ??
                cleanText(result.twitterTitle, maxTitleLength) ??
                pageUrl.hostname
        }
    };
};

export { type PreviewData, getPreview };
