import { regex } from "arkregex";

const xPostHostnames = new Set(["mobile.twitter.com", "mobile.x.com", "twitter.com", "x.com"]);

const xPostPathPattern = regex("/status/(?<tweetId>\\d+)(?:/|$)", "u");
const xArticlePathPattern = regex("^/[\\w]+/article/\\d+/?$", "u");

const videoIdPattern = regex("^[\\w-]{11}$", "u");
const youtubeVideoPathPattern = regex("^/(?:(?:shorts|live|embed)/)?(?<videoId>[\\w-]{11})(?:/|$)", "u");

type ReaderEmbed =
    | {
          kind: "xPost";
          tweetId: string;
      }
    | {
          kind: "youtube";
          videoId: string;
      };

const parseHttpUrl = (url: string): URL | null => {
    try {
        return new URL(url);
    } catch {
        return null;
    }
};

const xPostId = (url: URL): string | null => {
    if (!xPostHostnames.has(url.hostname)) {
        return null;
    }

    return xPostPathPattern.exec(url.pathname)?.groups.tweetId ?? null;
};

const youtubeVideoId = (url: URL): string | null => {
    const isYouTubeHost =
        url.hostname === "youtu.be" || url.hostname === "youtube.com" || url.hostname.endsWith(".youtube.com");

    if (!isYouTubeHost) {
        return null;
    }

    const fromQuery = url.searchParams.get("v");

    if (fromQuery !== null && videoIdPattern.test(fromQuery)) {
        return fromQuery;
    }

    return youtubeVideoPathPattern.exec(url.pathname)?.groups.videoId ?? null;
};

const embedFromUrl = (url: string): ReaderEmbed | null => {
    const parsed = parseHttpUrl(url);
    if (parsed === null) {
        return null;
    }

    const tweetId = xPostId(parsed);
    if (tweetId !== null) {
        return {
            kind: "xPost",
            tweetId
        };
    }

    const videoId = youtubeVideoId(parsed);
    if (videoId !== null) {
        return {
            kind: "youtube",
            videoId
        };
    }

    return null;
};

const isXPostUrl = (url: string): boolean => embedFromUrl(url)?.kind === "xPost";
const isXArticleUrl = (url: URL): boolean => xPostHostnames.has(url.hostname) && xArticlePathPattern.test(url.pathname);

export { embedFromUrl, isXArticleUrl, isXPostUrl };
