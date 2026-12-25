import { type BookmarkPreview, isXArticleUrl, isXPostUrl, parseImageUrl } from "./bookmark";
import { articleMarkdown, extractArticleContent } from "./articleContent";
import { fetchHtmlPage } from "./publicFetch";
import ogs from "open-graph-scraper";
import { parseHTML } from "linkedom";

const datePublishedKeys = [
    "datePublished",
    "https://schema.org/datePublished",
    "http://schema.org/datePublished"
] as const;

const maxDepth = 32;
const rootDepth = 0;
const childDepthStep = 1;
const maxDescriptionLength = 1000;
const maxSiteNameLength = 150;
const maxTitleLength = 300;
const textStart = 0;

const dateValue = (value: unknown): string | null => {
    if (typeof value === "string") return value.trim() || null;

    if (typeof value === "number") return Number.isFinite(value) ? String(value) : null;

    if (Array.isArray(value)) {
        for (const item of value) {
            const found = dateValue(item);

            if (found) return found;
        }

        return null;
    }

    if (value && typeof value === "object") {
        const entry = Object.entries(value).find(([key]) => key === "@value");
        if (entry) return dateValue(entry[1]);
    }

    return null;
};

const findDate = (value: unknown, depth: number): string | null => {
    const traversable = value !== null && typeof value === "object";

    if (depth > maxDepth || !traversable) return null;

    const isArray = Array.isArray(value);
    const entries: Array<[string, unknown]> = isArray ? [] : Object.entries(value);

    for (const [key, child] of entries) {
        if (datePublishedKeys.some((candidate) => candidate === key)) {
            const found = dateValue(child);
            if (found) return found;
        }
    }

    const children: unknown[] = isArray ? value : entries.map(([, entry]) => entry);

    for (const child of children) {
        const found = findDate(child, depth + childDepthStep);

        if (found) return found;
    }

    return null;
};

const jsonLdDatePublished = (jsonLD?: object[]): string | null => findDate(jsonLD, rootDepth);

const dateText = (value?: string): string | null => {
    const text = value?.trim() ?? "";

    return text === "" ? null : text;
};

const extractPublishedDate = (result: {
    articlePublishedTime?: string;
    jsonLD?: object[];
    ogDate?: string;
}): Date | null => {
    const raw = dateText(result.articlePublishedTime) ?? jsonLdDatePublished(result.jsonLD) ?? dateText(result.ogDate);

    if (!raw) return null;

    const parsed = new Date(raw);

    return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const cleanText = (value: string | null | undefined, length: number): string | null => {
    const trimmed = value?.trim();

    return trimmed ? trimmed.slice(textStart, length) : null;
};

const imageUrl = (value: string | null | undefined, pageUrl: URL): string | null => {
    if (!value?.trim()) return null;

    const resolved = URL.parse(value, pageUrl);

    if (!resolved) return null;

    const url = parseImageUrl(resolved.href);

    return url?.protocol === "https:" ? url.href : null;
};

type PreviewData = Omit<BookmarkPreview, "url"> & {
    content: string | null;
    publishedAt?: Date | null;
};

const extractXArticle = async (
    html: string,
    pageUrl: URL
): Promise<{ content: string | null; thumbnailUrl: string | null; title: string | null } | null> => {
    const { document } = parseHTML(html);
    const body = document.querySelector('[data-article-part="body"] [data-article-body-html]');

    if (!body) return null;

    const cover = document.querySelector('[data-article-part="cover"] img');
    const title = document.querySelector('[data-article-part="title"]');

    return {
        content: await articleMarkdown(body.innerHTML),
        thumbnailUrl: imageUrl(cover?.getAttribute("src"), pageUrl),
        title: cleanText(title?.textContent, maxTitleLength)
    };
};

const getPreview = async (url: URL): Promise<{ pageUrl: URL; preview: PreviewData }> => {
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

export { extractPublishedDate, getPreview, jsonLdDatePublished, type PreviewData };
