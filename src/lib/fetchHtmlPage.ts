import { decodeBuffer } from "encoding-sniffer";
import { detect } from "chardet";
import { parseContentType } from "./mediaType";
import { publicFetch } from "./publicFetch";
import { readCappedBody } from "./cappedBody";
import { userAgent } from "./userAgent";

const fetchTimeout = 8000;

const maxHtmlBytes = 2_097_152;
const encodingSampleBytes = 64_000;
const byteSampleStart = 0;

interface FetchedHtml {
    html: string;
    pageUrl: URL;
}

const fetchHtmlPage = async (url: URL): Promise<FetchedHtml> => {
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

export { fetchHtmlPage };
