import { isIP, isIPv6 } from "node:net";
import { isPublicAddress, parseContentType, readCappedBody, userAgent } from "./serverNetwork";
import { decodeBuffer } from "encoding-sniffer";
import { detect } from "chardet";
import { httpStatus } from "./http";
import { isXPostUrl } from "./bookmark";
import { lookup } from "node:dns/promises";

const bracketOffset = 1;
const maxRedirects = 5;
const fetchTimeout = 8000;
const maxHtmlBytes = 2_097_152;
const encodingSampleBytes = 64_000;
const byteSampleStart = 0;

const isRedirectStatus = (status: number): boolean =>
    status === httpStatus.found ||
    status === httpStatus.movedPermanently ||
    status === httpStatus.permanentRedirect ||
    status === httpStatus.seeOther ||
    status === httpStatus.temporaryRedirect;

const stripBrackets = (hostname: string): string =>
    hostname.startsWith("[") && hostname.endsWith("]") ? hostname.slice(bracketOffset, -bracketOffset) : hostname;

type AddressLookup = (hostname: string) => Promise<Array<{ address: string; family: number }>>;

const defaultLookup: AddressLookup = (hostname) => lookup(hostname, { all: true, order: "verbatim" });

// Reject the hostname when any resolved address is private, so DNS round-robin cannot reach the network.
const resolvePublicAddresses = async (hostname: string, lookupAddresses: AddressLookup): Promise<string[]> => {
    const literal = stripBrackets(hostname);

    if (isIP(literal)) {
        if (!isPublicAddress(literal)) throw new Error("The address is not public");

        return [literal];
    }

    const addresses = await lookupAddresses(hostname);
    const [first] = addresses;

    if (!first || addresses.some((entry) => !isPublicAddress(entry.address))) {
        throw new Error("The hostname does not resolve to a public address");
    }

    return addresses.map((entry) => entry.address);
};

const fetchFromAddress = async (url: URL, address: string, init: RequestInit): Promise<Response> => {
    const target = new URL(url);

    target.hostname = isIPv6(address) ? `[${address}]` : address;

    const headers = new Headers(init.headers);
    headers.set("host", url.host);
    // X rejects combined user agents. Recheck each redirect before overriding the caller’s header.
    if (isXPostUrl(url.href)) {
        headers.set("user-agent", "Twitterbot/1.0");
    }

    const options: RequestInit & { proxy: false; tls?: { serverName: string } } = {
        ...init,
        headers,
        proxy: false,
        redirect: "manual"
    };

    if (url.protocol === "https:") {
        options.tls = {
            serverName: stripBrackets(url.hostname)
        };
    }

    return fetch(target, options);
};

const fetchResolvedAddress = async (url: URL, init: RequestInit, resolve: AddressLookup): Promise<Response> => {
    const addresses = await resolvePublicAddresses(url.hostname, resolve);
    let failure: unknown = null;

    for (const address of addresses) {
        try {
            // oxlint-disable-next-line no-await-in-loop -- The next address is only dialed after this one fails.
            return await fetchFromAddress(url, address, init);
        } catch (error) {
            failure = error;
        }
    }

    throw failure;
};

const isFetchableUrl = (url: URL): boolean =>
    (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password;

const publicFetch = async (
    input: URL,
    init: RequestInit = {},
    resolve: AddressLookup = defaultLookup
): Promise<{ response: Response; url: URL }> => {
    let url = input;
    let hopsFollowed = 0;

    for (;;) {
        if (!isFetchableUrl(url)) throw new Error("Only public http and https URLs are fetchable");

        // oxlint-disable-next-line no-await-in-loop -- Hops are sequential: a redirect is only fetched after the previous response.
        const response = await fetchResolvedAddress(url, init, resolve);

        if (!isRedirectStatus(response.status)) return { response, url };

        // oxlint-disable-next-line no-await-in-loop -- Hops are sequential: a redirect is only fetched after the previous response.
        await response.body?.cancel();

        const location = response.headers.get("location");

        if (!location || hopsFollowed === maxRedirects) throw new Error("The redirect could not be followed");

        hopsFollowed++;
        url = new URL(location, url);
    }
};

const fetchHtmlPage = async (url: URL): Promise<{ html: string; pageUrl: URL }> => {
    const { response, url: pageUrl } = await publicFetch(url, {
        credentials: "omit",
        headers: {
            accept: "text/html, application/xhtml+xml",
            "user-agent": userAgent
        },
        signal: AbortSignal.timeout(fetchTimeout)
    });

    const contentType = parseContentType(response.headers.get("content-type"));
    const mediaType = contentType?.essence;
    const isHtml = mediaType === "text/html" || mediaType === "application/xhtml+xml";
    const usable = response.ok && response.body && isHtml;

    if (!usable) {
        await response.body?.cancel();

        throw new Error("Preview request did not return HTML");
    }

    const bytes = await readCappedBody(response.body, maxHtmlBytes);
    const html = decodeBuffer(bytes, {
        defaultEncoding: detect(bytes.subarray(byteSampleStart, encodingSampleBytes)) ?? "UTF-8",
        transportLayerEncodingLabel: contentType?.params.get("charset") ?? ""
    });

    return {
        html,
        pageUrl
    };
};

export { fetchHtmlPage, publicFetch };
