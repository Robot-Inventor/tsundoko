import { type ReaderContent, readerContentQuery } from "./readerData";
import type { QueryClient } from "@tanstack/react-query";

interface ReaderImageSize {
    height: number;
    width: number;
}

const aboveFoldTextLimit = 2000;
const imageLoadTimeoutMs = 3000;

const markdownImagePattern = /!\[[^\]]*\]\(\s*(?<url><[^>]+>|(?:[^\s()]|\([^()\s]*\))+)(?:\s+"[^"]*")?\s*\)/gu;

const escapedCharacterPattern = /\\(?<character>[!"#$%&'()*+,\-./:;<=>?@[\]\\^_`{|}~])/gu;

const htmlImagePattern = /<img\b[^>]*\bsrc="(?<url>[^"]+)"/giu;

const imageTagPattern = /<img\b[^>]*>/iu;

const srcAttributePattern = /\bsrc="(?<url>[^"]+)"/iu;

const widthAttributePattern = /\swidth\s*=/iu;

const heightAttributePattern = /\sheight\s*=/iu;

const urlAttributePattern = /\b(?<attr>src|href)="(?<url>[^"]+)"/giu;

const absolutizeReaderUrl = (url: string, baseUrl?: string): string => {
    if (!baseUrl) return url;

    return URL.parse(url, baseUrl)?.href ?? url;
};

const resolveRelativeUrls = (html: string, baseUrl?: string): string =>
    html.replace(urlAttributePattern, (_match, attr: string, url: string) => {
        const absolute = absolutizeReaderUrl(url.replaceAll("&amp;", "&"), baseUrl);

        return `${attr}="${absolute.replaceAll("&", "&amp;")}"`;
    });

const knownSizes = new Map<string, ReaderImageSize>();

const pendingLoads = new Map<string, Promise<void>>();

const aboveFoldReaderImageUrls = (content: string, baseUrl?: string): string[] => {
    const found: Array<{ index: number; url: string }> = [];

    for (const pattern of [markdownImagePattern, htmlImagePattern]) {
        for (const match of content.matchAll(pattern)) {
            const extracted = match.groups?.["url"]
                ?.replace(/^<|>$/gu, "")
                .replace(escapedCharacterPattern, "$<character>")
                .replaceAll("&amp;", "&");

            const url = extracted ? absolutizeReaderUrl(extracted, baseUrl) : extracted;

            if (url) {
                found.push({ index: match.index, url });
            }
        }
    }

    found.sort((left, right) => left.index - right.index);

    const urls: string[] = [];
    const seen = new Set<string>();

    for (const { index, url } of found) {
        const isAboveFold = !urls.length || index <= aboveFoldTextLimit;

        if (isAboveFold && !seen.has(url)) {
            seen.add(url);
            urls.push(url);
        }
    }

    return urls;
};

const withImageDimensions = (html: string, sizes: ReadonlyMap<string, ReaderImageSize>, baseUrl?: string): string => {
    const resolvedHtml = resolveRelativeUrls(html, baseUrl);
    const src = srcAttributePattern.exec(resolvedHtml)?.groups?.["url"]?.replaceAll("&amp;", "&");
    const size = src ? sizes.get(src) : null;

    const hasBothDimensions = widthAttributePattern.test(resolvedHtml) && heightAttributePattern.test(resolvedHtml);
    const shouldKeepOriginal = !imageTagPattern.test(resolvedHtml) || !size || hasBothDimensions;

    if (shouldKeepOriginal) return resolvedHtml;

    return resolvedHtml.replace(/<img\b/iu, `<img width="${String(size.width)}" height="${String(size.height)}"`);
};

const withKnownImageDimensions = (html: string, baseUrl?: string): string =>
    withImageDimensions(html, knownSizes, baseUrl);

const loadReaderImageSize = (url: string): Promise<void> => {
    if (knownSizes.has(url)) return Promise.resolve();

    const pending = pendingLoads.get(url);

    if (pending) return pending;

    const load = new Promise<void>((resolve) => {
        const image = new Image();
        const finish = (): void => {
            pendingLoads.delete(url);
            resolve();
        };

        const controller = new AbortController();
        const timeout = setTimeout(() => {
            controller.abort();
            finish();
        }, imageLoadTimeoutMs);

        image.addEventListener(
            "load",
            () => {
                if (image.naturalWidth && image.naturalHeight) {
                    knownSizes.set(url, { height: image.naturalHeight, width: image.naturalWidth });
                }

                clearTimeout(timeout);
                finish();
            },
            { once: true, signal: controller.signal }
        );

        image.addEventListener(
            "error",
            () => {
                clearTimeout(timeout);
                finish();
            },
            { once: true, signal: controller.signal }
        );

        image.src = url;
    });

    pendingLoads.set(url, load);

    return load;
};

const preloadAboveFoldImages = async (content: string, baseUrl?: string): Promise<void> => {
    await Promise.all(aboveFoldReaderImageUrls(content, baseUrl).map(loadReaderImageSize));
};

const applyKnownImageDimensions = (container: ParentNode): void => {
    for (const image of container.querySelectorAll("img")) {
        const src = image.getAttribute("src");
        const size = src ? knownSizes.get(src) : null;

        const hasDimensions = image.hasAttribute("width") && image.hasAttribute("height");

        if (size && !hasDimensions) {
            image.setAttribute("width", String(size.width));
            image.setAttribute("height", String(size.height));
        }
    }
};

const preloadBookmarkReaderImages = async (queryClient: QueryClient, bookmarkId: string): Promise<void> => {
    const content: ReaderContent | null = await queryClient.query(readerContentQuery(bookmarkId)).catch(() => null);

    if (content?.content) {
        await preloadAboveFoldImages(content.content, content.url);
    }
};

export {
    aboveFoldReaderImageUrls,
    applyKnownImageDimensions,
    preloadAboveFoldImages,
    preloadBookmarkReaderImages,
    resolveRelativeUrls,
    withImageDimensions,
    withKnownImageDimensions
};
