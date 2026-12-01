import { removeTrackingParams } from "./trackingParams";

const xHostnames = new Set([
    "x.com",
    "www.x.com",
    "mobile.x.com",
    "twitter.com",
    "www.twitter.com",
    "mobile.twitter.com"
]);

const amazonStorefronts = [
    "amazon.com",
    "amazon.de",
    "amazon.in",
    "amazon.co.jp",
    "amazon.co.uk",
    "amazon.ca",
    "amazon.com.br",
    "amazon.com.mx",
    "amazon.it",
    "amazon.fr",
    "amazon.es",
    "amazon.com.au"
] as const;

const amazonHostnames = new Set(amazonStorefronts.flatMap((host) => [host, `www.${host}`]));

const amazonProductPath = /\/(?:dp|gp\/product)\/(?<asin>[^/?#]+)/u;

const normalizeBookmarkUrl = (url: URL): string => {
    const normalized = new URL(url);
    normalized.hash = "";

    if (xHostnames.has(normalized.hostname)) {
        normalized.hostname = "x.com";
        normalized.protocol = "https:";
        normalized.searchParams.delete("a");
        normalized.searchParams.delete("s");
    }

    if (amazonHostnames.has(normalized.hostname)) {
        const asin = amazonProductPath.exec(normalized.pathname)?.groups?.["asin"];

        if (asin) {
            return `https://${normalized.hostname}/dp/${asin}`;
        }
    }

    removeTrackingParams(normalized);

    return normalized.href;
};

export { normalizeBookmarkUrl };
