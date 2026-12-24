import { createHash, randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { parseContentType, readCappedBody, userAgent } from "./serverNetwork";
import { parseImageUrl } from "./bookmark";
import { publicFetch } from "./publicFetch";
import sharp from "sharp";

const avatarSize = 64;
const hexRadix = 16;
const byteHexDigits = 2;

const hashEmail = async (email: string): Promise<string> => {
    const bytes = new TextEncoder().encode(email.trim().toLowerCase());
    const digest = await crypto.subtle.digest("SHA-256", bytes);

    return Array.from(new Uint8Array(digest), (byte) => byte.toString(hexRadix).padStart(byteHexDigits, "0")).join("");
};

const getGravatarUrl = async (email: string): Promise<string> =>
    `https://gravatar.com/avatar/${await hashEmail(email)}?d=404&s=${String(avatarSize)}`;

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

const avatarSizePx = 256;
const avatarQuality = 80;
const maxAvatarPixels = 16_777_216;

const avatarTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

const isAvatarType = (contentType: string): boolean => avatarTypes.has(parseContentType(contentType)?.essence ?? "");

const renderAvatar = async (bytes: Uint8Array<ArrayBuffer>): Promise<string> => {
    const webp = await sharp(bytes, { limitInputPixels: maxAvatarPixels })
        .rotate()
        .resize(avatarSizePx, avatarSizePx, { fit: "cover" })
        .webp({ quality: avatarQuality })
        .toBuffer();

    return `data:image/webp;base64,${webp.toString("base64")}`;
};

const dataRoot = "data";
const thumbnailsDir = resolve(dataRoot, "images", "thumbnails");
const faviconsDir = resolve(dataRoot, "images", "favicons");

const thumbnailWidthPx = 800;
const faviconWidthPx = 64;
const webpQuality = 80;
const maxImagePixels = 16_777_216;

const renderWebp = async (bytes: Uint8Array, width: number): Promise<Uint8Array<ArrayBuffer>> => {
    const encoded = await sharp(bytes, { limitInputPixels: maxImagePixels })
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: webpQuality })
        .toBuffer();

    return new Uint8Array(encoded);
};

const readCached = async (path: string): Promise<Uint8Array<ArrayBuffer> | null> => {
    try {
        return new Uint8Array(await readFile(path));
    } catch {
        return null;
    }
};

const writeCached = async (path: string, bytes: Uint8Array): Promise<void> => {
    await mkdir(dirname(path), { recursive: true });

    const temporary = `${path}.${randomUUID()}.tmp`;
    await writeFile(temporary, bytes);
    await rename(temporary, path);
};

const unlinkQuietly = async (path: string): Promise<void> => {
    await unlink(path).catch(() => null);
};

const thumbnailCachePath = (id: string): string => resolve(thumbnailsDir, `${id}.webp`);

const faviconCacheKey = (hostname: string): string => createHash("sha256").update(hostname).digest("hex");

const faviconCachePath = (hostname: string): string => resolve(faviconsDir, `${faviconCacheKey(hostname)}.webp`);

const saveImage = async (path: string, source: Uint8Array, width: number): Promise<Uint8Array<ArrayBuffer>> => {
    const webp = await renderWebp(source, width);
    await writeCached(path, webp);

    return webp;
};

const readThumbnail = (id: string): Promise<Uint8Array<ArrayBuffer> | null> => readCached(thumbnailCachePath(id));

const readFavicon = (hostname: string): Promise<Uint8Array<ArrayBuffer> | null> =>
    readCached(faviconCachePath(hostname));

const cacheRenderedThumbnail = (id: string, png: Uint8Array): Promise<Uint8Array<ArrayBuffer>> =>
    saveImage(thumbnailCachePath(id), png, thumbnailWidthPx);

const cacheRemoteThumbnail = async (id: string, imageUrl: string): Promise<Uint8Array<ArrayBuffer> | null> => {
    const image = await fetchValidImage(imageUrl);

    return image ? cacheRenderedThumbnail(id, image.bytes) : null;
};

const googleFaviconUrl = (hostname: string): string => {
    const url = new URL("https://www.google.com/s2/favicons");
    url.searchParams.set("domain", hostname);
    url.searchParams.set("sz", "128");

    return url.href;
};

const faviconSourceUrls = (faviconUrl: string | null, hostname: string): [string, ...string[]] => {
    const google = googleFaviconUrl(hostname);

    return faviconUrl && !faviconUrl.endsWith(".svg") ? [faviconUrl, google] : [google];
};

const cacheRemoteFavicon = async (
    hostname: string,
    faviconUrl: string | null
): Promise<Uint8Array<ArrayBuffer> | null> => {
    /* oxlint-disable no-await-in-loop -- Sources are fallbacks in priority order; fetching them in parallel wastes requests. */
    for (const source of faviconSourceUrls(faviconUrl, hostname)) {
        try {
            const image = await fetchValidImage(source);

            if (image) {
                return await saveImage(faviconCachePath(hostname), image.bytes, faviconWidthPx);
            }
        } catch {
            // A source that cannot be fetched or decoded falls through to the next one.
        }
    }

    return null;
};

const deleteThumbnail = (id: string): Promise<void> => unlinkQuietly(thumbnailCachePath(id));

const deleteFavicon = (hostname: string): Promise<void> => unlinkQuietly(faviconCachePath(hostname));

export {
    cacheRemoteFavicon,
    cacheRemoteThumbnail,
    cacheRenderedThumbnail,
    deleteFavicon,
    deleteThumbnail,
    faviconCacheKey,
    fetchValidImage,
    getGravatarUrl,
    googleFaviconUrl,
    isAvatarType,
    readFavicon,
    readThumbnail,
    renderAvatar,
    renderWebp
};
