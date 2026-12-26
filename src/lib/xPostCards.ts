import type { LinkMeta, ResolvedLink, Xeet } from "@xeet/core";
import { publicFetch } from "./publicFetch";
import { regex } from "arkregex";

const maxCardLinks = 4;
const firstUrlIndex = 0;
const noLinks = 0;

const urlPattern = regex("https?://\\S+", "gu");

const trailingPunctuation = /[.,;:!?]+$/u;

const cardFetch: typeof fetch = (input, init) =>
    publicFetch(new URL(input instanceof Request ? input.url : input.toString()), init).then(
        ({ response }) => response
    );

const toLinkMeta = ({ meta, image }: ResolvedLink): LinkMeta => {
    if (!image?.data) return meta;

    return {
        ...meta,
        image: {
            data: image.data,
            height: image.height,
            width: image.width
        }
    };
};

const buildPostLinks = async (xeet: Xeet, text: string): Promise<Record<string, LinkMeta> | null> => {
    const urls = [...text.matchAll(urlPattern)]
        .map(([url]) => url.replace(trailingPunctuation, ""))
        .slice(firstUrlIndex, maxCardLinks);

    const host = xeet.whatwgHost({ fetch: cardFetch });
    const entries = await Promise.all(
        urls.map(async (url) => {
            const resolved = await xeet.resolveLinks(url, { media: true }, host).catch(() => null);

            return resolved ? [url, toLinkMeta(resolved)] : null;
        })
    );

    const links = Object.fromEntries(entries.filter((entry): entry is [string, LinkMeta] => entry !== null));

    return Object.keys(links).length > noLinks ? links : null;
};

export { buildPostLinks };
