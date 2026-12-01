import { jsonLdDatePublished } from "./jsonLdDate";

interface DateScrapeResult {
    articlePublishedTime?: string;
    jsonLD?: object[];
    ogDate?: string;
}

const dateText = (value?: string): string | null => {
    const text = value?.trim() ?? "";

    return text === "" ? null : text;
};

const extractPublishedDate = (result: DateScrapeResult): Date | null => {
    const raw = dateText(result.articlePublishedTime) ?? jsonLdDatePublished(result.jsonLD) ?? dateText(result.ogDate);

    if (!raw) {
        return null;
    }

    const parsed = new Date(raw);

    return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export { extractPublishedDate };
