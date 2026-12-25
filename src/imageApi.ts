import { type Context, Hono } from "hono";
import { RateLimiterRes, createRateLimiter, rateLimitMiddleware, runImageOutbound } from "./lib/serverNetwork";
import {
    cacheRemoteFavicon,
    cacheRemoteThumbnail,
    fetchValidImage,
    googleFaviconUrl,
    readFavicon,
    readThumbnail
} from "./lib/imageCache";
import type { AuthEnv } from "./authApi";
import { getBookmarkImageUrls } from "./db/bookmarks";
import { httpStatus } from "./lib/http";
import { type } from "arktype";
import { validator } from "hono/validator";

const imageRateLimit = rateLimitMiddleware(createRateLimiter({ limit: 5000 }));
const bookmarkId = type("string.uuid");

const imageIdQuery = validator("query", (value): string | null => {
    const raw = value["id"];
    const id = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";

    return bookmarkId(id) instanceof type.errors ? null : id;
});

const rateLimited = (context: Context<AuthEnv>): Response => {
    context.header("Retry-After", "1");

    return context.body(null, httpStatus.serviceUnavailable);
};

const serveCached = (context: Context<AuthEnv>, webp: Uint8Array<ArrayBuffer>): Response => {
    context.header("content-type", "image/webp");
    context.header("Cache-Control", "private, max-age=2592000, immutable");

    return context.body(webp);
};

const serveImage = async (context: Context<AuthEnv>, imageUrl: string | null): Promise<Response> => {
    if (!imageUrl) return context.body(null, httpStatus.notFound);

    try {
        const image = await runImageOutbound(context.get("userId"), () => fetchValidImage(imageUrl));

        if (!image) return context.body(null, httpStatus.badGateway);

        context.header("content-type", image.mediaType);
        context.header("Cache-Control", "private, max-age=86400");

        return context.body(image.bytes);
    } catch (error) {
        return error instanceof RateLimiterRes ? rateLimited(context) : context.body(null, httpStatus.badGateway);
    }
};

const fillCache = async (
    context: Context<AuthEnv>,
    fill: () => Promise<Uint8Array<ArrayBuffer> | null>,
    fallbackUrl: string | null
): Promise<Response> => {
    try {
        const cached = await runImageOutbound(context.get("userId"), fill);

        if (cached) return serveCached(context, cached);
    } catch (error) {
        if (error instanceof RateLimiterRes) return rateLimited(context);
    }

    return serveImage(context, fallbackUrl);
};

const imageApi = new Hono<AuthEnv>()
    .get("/api/thumbnail", imageRateLimit, imageIdQuery, async (context) => {
        const id = context.req.valid("query");
        const bookmark = id ? await getBookmarkImageUrls(id, context.get("userId")) : null;

        if (!id || !bookmark) return context.body(null, httpStatus.notFound);

        const stored = await readThumbnail(id);

        if (stored) return serveCached(context, stored);

        const { thumbnailUrl } = bookmark;

        return fillCache(
            context,
            () => (thumbnailUrl ? cacheRemoteThumbnail(id, thumbnailUrl) : Promise.resolve(null)),
            thumbnailUrl
        );
    })
    .get("/api/favicon", imageRateLimit, imageIdQuery, async (context) => {
        const id = context.req.valid("query");
        const bookmark = id ? await getBookmarkImageUrls(id, context.get("userId")) : null;

        if (!bookmark) return context.body(null, httpStatus.notFound);

        const { hostname } = new URL(bookmark.url);
        const stored = await readFavicon(hostname);

        if (stored) return serveCached(context, stored);

        return fillCache(context, () => cacheRemoteFavicon(hostname, bookmark.faviconUrl), googleFaviconUrl(hostname));
    });

export { imageApi };
