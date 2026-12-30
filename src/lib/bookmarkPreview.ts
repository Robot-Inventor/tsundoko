import { type PreviewData, getPreview } from "./preview";
import { type SavedBookmark, isXPostUrl } from "./bookmark";
import { type XPostThumbnail, renderXPost } from "./xPostPreview";
import { cacheRemoteFavicon, cacheRemoteThumbnail, cacheRenderedThumbnail, readFavicon } from "./imageCache";
import { runImageOutbound, runOutbound } from "./serverNetwork";

const warmImageCache = async (
    userId: string,
    { faviconUrl, id, thumbnailUrl, url }: SavedBookmark,
    xPostPng: Uint8Array | null
): Promise<void> => {
    const { hostname } = new URL(url);
    const cachedFavicon = await readFavicon(hostname);
    const tasks: Array<Promise<unknown>> = [];

    if (xPostPng) {
        tasks.push(runImageOutbound(userId, () => cacheRenderedThumbnail(id, xPostPng)));
    } else if (thumbnailUrl) {
        tasks.push(runImageOutbound(userId, () => cacheRemoteThumbnail(id, thumbnailUrl)));
    }

    if (!cachedFavicon) {
        tasks.push(runImageOutbound(userId, () => cacheRemoteFavicon(hostname, faviconUrl)));
    }

    await Promise.allSettled(tasks);
};

interface FetchedPreview {
    preview: PreviewData | null;
    url: URL;
    xPost: XPostThumbnail | null;
}

const fetchPreview = async (userId: string, url: URL): Promise<FetchedPreview> => {
    const fetchedPage = await runOutbound(userId, () => getPreview(url)).catch((error: unknown) => {
        // oxlint-disable-next-line no-console -- Server-side diagnostics are console's legitimate use.
        console.warn("Page preview fetch failed:", url.hostname, error);

        return null;
    });

    const pageUrl = fetchedPage?.pageUrl ?? url;
    const preview = fetchedPage?.preview ?? null;

    const isPost = preview && !preview.content && isXPostUrl(pageUrl.href);

    if (!isPost) {
        return {
            preview,
            url: pageUrl,
            xPost: null
        };
    }

    const xPost = await runOutbound(userId, () => renderXPost(preview)).catch((error: unknown) => {
        // oxlint-disable-next-line no-console -- Server-side diagnostics are console's legitimate use.
        console.warn("X post thumbnail rendering failed:", error);

        return null;
    });

    return {
        preview: {
            ...preview,
            thumbnailUrl: null
        },
        url: pageUrl,
        xPost
    };
};

export { type FetchedPreview, fetchPreview, warmImageCache };
