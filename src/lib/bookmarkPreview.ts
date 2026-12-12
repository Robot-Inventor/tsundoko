import { type PreviewData, getPreview } from "./preview";
import { type XPostThumbnail, renderXPost } from "./xPost";
import { cacheRemoteFavicon, cacheRemoteThumbnail, cacheRenderedThumbnail, readFavicon } from "./imageCache";
import { runImageOutbound, runOutbound } from "./outboundLimit";
import type { SavedBookmark } from "./bookmark";
import { isXPostUrl } from "./embedUrl";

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
    const [xPost, fetchedPage] = await Promise.all([
        isXPostUrl(url.href)
            ? runOutbound(userId, () => renderXPost(url)).catch((error: unknown) => {
                  // oxlint-disable-next-line no-console -- Server-side diagnostics are console's legitimate use.
                  console.warn("X post thumbnail rendering failed:", error);

                  return null;
              })
            : null,
        runOutbound(userId, () => getPreview(url)).catch((error: unknown) => {
            // oxlint-disable-next-line no-console -- Server-side diagnostics are console's legitimate use.
            console.warn("Page preview fetch failed:", url.hostname, error);

            return null;
        })
    ]);

    return {
        preview: fetchedPage?.preview ?? null,
        url: fetchedPage?.pageUrl ?? url,
        xPost: fetchedPage?.preview.content ? null : xPost
    };
};

export { type FetchedPreview, fetchPreview, warmImageCache };
