import { type PreviewData, getPreview } from "./preview";
import { type XPostThumbnail, renderXPost } from "./xPost";
import { cacheRemoteFavicon, cacheRemoteThumbnail, cacheRenderedThumbnail, readFavicon } from "./imageCache";
import { runImageOutbound, runOutbound } from "./outboundLimit";
import { isXPostUrl } from "./embedUrl";

interface BookmarkImageSources {
    faviconUrl: string | null;
    hostname: string;
    id: string;
    thumbnailUrl: string | null;
}

type ImageTask = () => Promise<Uint8Array<ArrayBuffer> | null>;

const warmImageCache = async (
    userId: string,
    sources: BookmarkImageSources,
    xPostPng: Uint8Array | null
): Promise<void> => {
    const cachedFavicon = await readFavicon(sources.hostname);
    const { thumbnailUrl } = sources;
    let thumbnail: ImageTask | null = null;
    let favicon: ImageTask | null = null;

    if (xPostPng) {
        thumbnail = (): Promise<Uint8Array<ArrayBuffer> | null> => cacheRenderedThumbnail(sources.id, xPostPng);
    } else if (thumbnailUrl) {
        thumbnail = (): Promise<Uint8Array<ArrayBuffer> | null> => cacheRemoteThumbnail(sources.id, thumbnailUrl);
    }

    if (!cachedFavicon) {
        favicon = (): Promise<Uint8Array<ArrayBuffer> | null> =>
            cacheRemoteFavicon(sources.hostname, sources.faviconUrl);
    }

    await Promise.all(
        [thumbnail, favicon].map(async (task) => (task ? runImageOutbound(userId, task).catch(() => null) : null))
    );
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

export { fetchPreview, warmImageCache };
