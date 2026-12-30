import { type PreviewData, getPreview } from "./preview";
import { cacheRemoteFavicon, cacheRemoteThumbnail, readFavicon } from "./imageCache";
import { runImageOutbound, runOutbound } from "./serverNetwork";
import type { SavedBookmark } from "./bookmark";

const warmImageCache = async (userId: string, { faviconUrl, id, thumbnailUrl, url }: SavedBookmark): Promise<void> => {
    const { hostname } = new URL(url);
    const cachedFavicon = await readFavicon(hostname);
    const tasks: Array<Promise<unknown>> = [];

    if (thumbnailUrl) {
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
}

const fetchPreview = async (userId: string, url: URL): Promise<FetchedPreview> => {
    const fetchedPage = await runOutbound(userId, () => getPreview(url)).catch((error: unknown) => {
        // oxlint-disable-next-line no-console -- Server-side diagnostics are console's legitimate use.
        console.warn("Page preview fetch failed:", url.hostname, error);

        return null;
    });

    return {
        preview: fetchedPage?.preview ?? null,
        url: fetchedPage?.pageUrl ?? url
    };
};

export { type FetchedPreview, fetchPreview, warmImageCache };
