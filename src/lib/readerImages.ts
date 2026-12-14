import { type ReaderContent, loadReaderContent } from "./readerContent";
import { queryClient } from "./queryClient";
import { queryKeys } from "./queryKeys";

interface ReaderImageSize {
    height: number;
    width: number;
}

const aboveFoldTextLimit = 2000;
const imageLoadTimeoutMs = 3000;

const markdownImagePattern = /!\[[^\]]*\]\(\s*(?<url><[^>]+>|(?:[^\s()]|\([^()\s]*\))+)(?:\s+"[^"]*")?\s*\)/gu;
const htmlImagePattern = /<img\b[^>]*\bsrc="(?<url>[^"]+)"/giu;
const imageTagPattern = /<img\b[^>]*>/iu;
const srcAttributePattern = /\bsrc="(?<url>[^"]+)"/iu;
const widthAttributePattern = /\swidth\s*=/iu;
const heightAttributePattern = /\sheight\s*=/iu;

const knownSizes = new Map<string, ReaderImageSize>();
const pendingLoads = new Map<string, Promise<void>>();

const aboveFoldReaderImageUrls = (content: string): string[] => {
    const found: Array<{ index: number; url: string }> = [];

    for (const pattern of [markdownImagePattern, htmlImagePattern]) {
        for (const match of content.matchAll(pattern)) {
            const url = match.groups?.["url"]?.replace(/^<|>$/gu, "");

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

const withImageDimensions = (html: string, sizes: ReadonlyMap<string, ReaderImageSize>): string => {
    const src = srcAttributePattern.exec(html)?.groups?.["url"]?.replaceAll("&amp;", "&");
    const size = src ? sizes.get(src) : null;

    const hasBothDimensions = widthAttributePattern.test(html) && heightAttributePattern.test(html);
    const shouldKeepOriginal = !imageTagPattern.test(html) || !size || hasBothDimensions;

    if (shouldKeepOriginal) {
        return html;
    }

    return html.replace(/<img\b/iu, `<img width="${String(size.width)}" height="${String(size.height)}"`);
};

const withKnownImageDimensions = (html: string): string => withImageDimensions(html, knownSizes);

const recordImageSize = (url: string, image: HTMLImageElement): void => {
    if (image.naturalWidth && image.naturalHeight) {
        knownSizes.set(url, {
            height: image.naturalHeight,
            width: image.naturalWidth
        });
    }
};

const loadReaderImageSize = (url: string): Promise<void> => {
    if (knownSizes.has(url)) {
        return Promise.resolve();
    }

    const pending = pendingLoads.get(url);

    if (pending) {
        return pending;
    }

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
                recordImageSize(url, image);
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

const preloadAboveFoldImages = async (content: string): Promise<void> => {
    await Promise.all(aboveFoldReaderImageUrls(content).map(loadReaderImageSize));
};

const preloadBookmarkReaderImages = async (bookmarkId: string): Promise<void> => {
    const content: ReaderContent | null = await queryClient
        .query({
            queryFn: () => loadReaderContent(bookmarkId),
            queryKey: queryKeys.bookmarkContent(bookmarkId),
            staleTime: "static"
        })
        .catch(() => null);

    if (content?.content) {
        await preloadAboveFoldImages(content.content);
    }
};

export {
    aboveFoldReaderImageUrls,
    preloadAboveFoldImages,
    preloadBookmarkReaderImages,
    withImageDimensions,
    withKnownImageDimensions
};
