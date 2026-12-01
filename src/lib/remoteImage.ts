import { parseContentType } from "./mediaType";
import { parseImageUrl } from "./bookmarkUrl";
import { publicFetch } from "./publicFetch";
import { readCappedBody } from "./cappedBody";
import { userAgent } from "./userAgent";

const fetchTimeout = 8000;
const maxImageBytes = 10_485_760;

interface RemoteImage {
    bytes: Uint8Array<ArrayBuffer>;
    mediaType: string;
}

const fetchValidImage = async (imageUrl: string): Promise<RemoteImage | null> => {
    const url = parseImageUrl(imageUrl);

    if (!url) {
        return null;
    }

    const { response } = await publicFetch(url, {
        credentials: "omit",
        headers: {
            accept: "image/*",
            "user-agent": userAgent
        },
        signal: AbortSignal.timeout(fetchTimeout)
    });

    // SVG can execute scripts when served as a document, so only raster images are proxied.
    const contentType = parseContentType(response.headers.get("content-type"));
    const usable =
        response.ok && contentType?.type === "image" && !contentType.subtype.startsWith("svg") && response.body;

    if (!usable) {
        await response.body?.cancel();

        return null;
    }

    return {
        bytes: new Uint8Array(await readCappedBody(response.body, maxImageBytes)),
        mediaType: contentType.essence
    };
};

export { fetchValidImage };
