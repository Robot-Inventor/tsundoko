import { type XTweet, parseXStatus, toXeetPost } from "./fxtwitter";
import { parseContentType, readCappedBody } from "./serverNetwork";
import { buildPostLinks } from "./xPostCards";
import { embedFromUrl } from "./bookmark";
import { loadXeet } from "@xeet/core/node";
import { publicFetch } from "./publicFetch";

const renderWidth = 390;
const renderDpr = 2;
const maxXPostTitleLength = 100;
const maxThumbnailBytes = 5_242_880;
const maxApiResponseBytes = 2_097_152;
const fetchTimeout = 8000;
const textStart = 0;

const fxtwitterStatusUrl = "https://api.fxtwitter.com/2/status";

const titleSegmenter = new Intl.Segmenter("ja", { granularity: "grapheme" });

interface XPostThumbnail {
    description: string | null;
    png: Uint8Array;
    siteName: string;
    title: string | null;
}

const fetchXStatus = async (tweetId: string): Promise<XTweet> => {
    const { response } = await publicFetch(new URL(`${fxtwitterStatusUrl}/${tweetId}`), {
        credentials: "omit",
        headers: {
            accept: "application/json"
        },
        signal: AbortSignal.timeout(fetchTimeout)
    });

    const contentType = parseContentType(response.headers.get("content-type"));
    const usable = response.ok && response.body && contentType?.essence === "application/json";

    if (!usable) {
        await response.body?.cancel();

        throw new Error("The Fxtwitter API response was not usable");
    }

    const bytes = await readCappedBody(response.body, maxApiResponseBytes);

    return parseXStatus(JSON.parse(new TextDecoder().decode(bytes)));
};

const renderXStatus = async (tweet: XTweet): Promise<XPostThumbnail> => {
    const [xeet, post, links] = await Promise.all([
        loadXeet(),
        toXeetPost(tweet),
        loadXeet().then((loadedXeet) => buildPostLinks(loadedXeet, tweet.text))
    ]);

    if (links) {
        post.links = links;
    }

    const { png } = xeet.render(
        {
            now: new Date().toISOString(),
            ...post
        },
        {
            dpr: renderDpr,
            theme: "dark",
            width: renderWidth
        }
    );

    if (png.byteLength > maxThumbnailBytes) throw new Error("Rendered X post thumbnail exceeded its size limit");

    const description = tweet.text.trim();

    return {
        description: description || null,
        png,
        siteName: `X (@${tweet.author.screen_name})`,
        title: description
            ? Array.from(titleSegmenter.segment(description), (segment) => segment.segment)
                  .slice(textStart, maxXPostTitleLength)
                  .join("")
            : null
    };
};

const renderXPost = async (url: URL): Promise<XPostThumbnail> => {
    const embed = embedFromUrl(url.href);

    if (embed?.kind !== "xPost") throw new Error("The URL is not an X post");

    return renderXStatus(await fetchXStatus(embed.tweetId));
};

export { renderXPost, renderXStatus, type XPostThumbnail };
