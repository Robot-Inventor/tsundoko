import { articleMarkdown, extractArticleContent } from "./articleContent";
import { isXArticleUrl, isXPostUrl } from "./embedUrl";
import type { BookmarkPreview } from "./bookmark";
import { extractPublishedDate } from "./publishedDate";
import { fetchHtmlPage } from "./fetchHtmlPage";
import ogs from "open-graph-scraper";
import { parseHTML } from "linkedom";
import { parseImageUrl } from "./bookmarkUrl";

const maxDescriptionLength = 1000;
const maxSiteNameLength = 150;
const maxTitleLength = 300;
const textStart = 0;

const cleanText = (value: string | null | undefined, length: number): string | null => {
    const trimmed = value?.trim();

    return trimmed ? trimmed.slice(textStart, length) : null;
};

const imageUrl = (value: string | null | undefined, pageUrl: URL): string | null => {
    if (!value?.trim()) {
        return null;
    }

    const resolved = URL.parse(value, pageUrl);

    if (!resolved) {
        return null;
    }

    const url = parseImageUrl(resolved.href);

    return url?.protocol === "https:" ? url.href : null;
};

type PreviewData = Omit<BookmarkPreview, "url"> & {
    content: string | null;
    publishedAt?: Date | null;
};

interface FetchedPage {
    pageUrl: URL;
    preview: PreviewData;
}

interface XArticlePreview {
    content: string | null;
    thumbnailUrl: string | null;
    title: string | null;
}

const extractXArticle = async (html: string, pageUrl: URL): Promise<XArticlePreview | null> => {
    const { document } = parseHTML(html);
    const body = document.querySelector('[data-article-part="body"] [data-article-body-html]');

    if (!body) {
        return null;
    }

    const cover = document.querySelector('[data-article-part="cover"] img');
    const title = document.querySelector('[data-article-part="title"]');

    return {
        content: await articleMarkdown(body.innerHTML),
        thumbnailUrl: imageUrl(cover?.getAttribute("src"), pageUrl),
        title: cleanText(title?.textContent, maxTitleLength)
    };
};

const getPreview = async (url: URL): Promise<FetchedPage> => {
    const { html, pageUrl } = await fetchHtmlPage(url);

    const { result } = await ogs({ html, onlyGetOpenGraphInfo: ["image"] });

    const isXPage = isXArticleUrl(pageUrl) || isXPostUrl(pageUrl.href);
    const article = isXPage ? await extractXArticle(html, pageUrl) : null;
    const content = isXPage || isXPostUrl(url.href) ? (article?.content ?? null) : await extractArticleContent(html);

    return {
        pageUrl,
        preview: {
            content,
            description:
                cleanText(result.ogDescription, maxDescriptionLength) ??
                cleanText(result.twitterDescription, maxDescriptionLength),
            faviconUrl: imageUrl(result.favicon, pageUrl),
            publishedAt: extractPublishedDate(result),
            siteName: cleanText(result.ogSiteName, maxSiteNameLength) ?? pageUrl.hostname,
            thumbnailUrl: article
                ? article.thumbnailUrl
                : (imageUrl(result.ogImage?.[0]?.url, pageUrl) ?? imageUrl(result.twitterImage?.[0]?.url, pageUrl)),
            title:
                article?.title ??
                cleanText(result.ogTitle, maxTitleLength) ??
                cleanText(result.twitterTitle, maxTitleLength) ??
                pageUrl.hostname
        }
    };
};

export { type PreviewData, getPreview };
