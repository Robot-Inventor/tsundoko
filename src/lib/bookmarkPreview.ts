import { type PreviewData, getPreview } from "./preview";
import { type SavedBookmark, isXPostUrl } from "./bookmark";
import { cacheRemoteFavicon, cacheRemoteThumbnail, cacheRenderedThumbnail, readFavicon } from "./imageCache";
import { runImageOutbound, runOutbound } from "./serverNetwork";
import dns from "node:dns/promises";
import { loadXeet } from "@xeet/core/node";

const renderWidth = 390;
const renderDpr = 2;
const maxXPostTitleLength = 100;
const maxThumbnailBytes = 5_242_880;
const textStart = 0;

const titleSegmenter = new Intl.Segmenter("ja", { granularity: "grapheme" });

const firstGraphemes = (text: string, length: number): string =>
    Array.from(titleSegmenter.segment(text), (segment) => segment.segment)
        .slice(textStart, length)
        .join("");

interface XPostThumbnail {
    png: Uint8Array;
    siteName: string;
    title: string | null;
}

const renderXPost = async (url: URL): Promise<XPostThumbnail> => {
    const xeet = await loadXeet();
    const host = xeet.whatwgHost({ lookup: (hostname) => dns.resolve(hostname) });
    const { post } = await xeet.resolve(
        url.href,
        {
            dpr: renderDpr,
            media: true,
            width: renderWidth
        },
        host
    );

    const { png } = xeet.render(post, {
        dpr: renderDpr,
        theme: "dark",
        width: renderWidth
    });

    if (png.byteLength > maxThumbnailBytes) {
        throw new Error("Rendered X post thumbnail exceeded its size limit");
    }

    const text = post.text.trim();

    return {
        png,
        siteName: post.author?.handle ? `X (@${post.author.handle})` : "X",
        title: text ? firstGraphemes(text, maxXPostTitleLength) : null
    };
};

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
