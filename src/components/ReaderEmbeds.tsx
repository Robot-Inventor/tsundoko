import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import LiteYouTubeEmbed from "react-lite-youtube-embed";
import { currentTheme } from "../lib/i18n";
import { type } from "arktype";
import { useTranslation } from "react-i18next";

// The X embed page reports its rendered height via postMessage after loading
// (`twttr.private.resize`), so the iframe can grow to fit without an inner scrollbar.
const xEmbedOrigins = new Set(["https://platform.twitter.com", "https://platform.x.com"]);
const defaultXEmbedHeight = 250;
const noHeight = 0;
// Cap the reported height so a malicious message cannot stretch the reader page.
const maxXEmbedHeight = 1400;

const xResizeCall = type({
    method: "string",
    "params?": type({ "height?": "number|string" }).array()
});

const xResizePayload = type({ "twttr.embed": xResizeCall.or(xResizeCall.array()) });

// Some browsers deliver the message as a JSON string instead of a structured object.
const xResizeMessage = xResizePayload.or(type("string.json.parse").to(xResizePayload));

const resizeHeight = (data: unknown): number | null => {
    const message = xResizeMessage(data);
    if (message instanceof type.errors) return null;

    const calls = message["twttr.embed"];

    for (const call of Array.isArray(calls) ? calls : [calls]) {
        if (call.method === "twttr.private.resize") {
            const [firstParam] = call.params ?? [];
            const height = Number(firstParam?.height);

            if (Number.isFinite(height) && height > noHeight) {
                return Math.min(Math.ceil(height), maxXEmbedHeight);
            }
        }
    }

    return null;
};

const subscribeTheme = (onChange: () => void): (() => void) => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");

    media.addEventListener("change", onChange);

    return (): void => {
        media.removeEventListener("change", onChange);
    };
};

const serverTheme = (): "light" => "light";

const XPostEmbed = ({ title, tweetId }: { title: string; tweetId: string }): ReactNode => {
    const iframeRef = useRef<HTMLIFrameElement>(null);
    const [height, setHeight] = useState(defaultXEmbedHeight);
    const theme = useSyncExternalStore(subscribeTheme, currentTheme, serverTheme);

    useEffect(() => {
        const onMessage = (event: MessageEvent): void => {
            if (!xEmbedOrigins.has(event.origin)) return;

            if (iframeRef.current && event.source !== iframeRef.current.contentWindow) return;

            const resized = resizeHeight(event.data);

            if (resized !== null) {
                setHeight(resized);
            }
        };

        window.addEventListener("message", onMessage);

        return (): void => {
            window.removeEventListener("message", onMessage);
        };
    }, []);

    return (
        <iframe
            ref={iframeRef}
            allow="fullscreen"
            className="w-full max-w-[550px]"
            loading="lazy"
            // oxlint-disable-next-line iframe-missing-sandbox react-doctor/iframe-missing-sandbox -- The embed is cross-origin, so it cannot strip its own sandbox; dropping allow-same-origin would break its storage access.
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
            src={`https://platform.twitter.com/embed/Tweet.html?dnt=true&id=${encodeURIComponent(tweetId)}&theme=${theme}`}
            style={{ height }}
            title={title}
        />
    );
};

const YouTubeEmbed = ({ title, videoId }: { title: string; videoId: string }): ReactNode => {
    const { t: translate } = useTranslation();

    return (
        <LiteYouTubeEmbed announce={translate("reader.playVideo")} cookie={false} id={videoId} lazyLoad title={title} />
    );
};

export { YouTubeEmbed, XPostEmbed };
