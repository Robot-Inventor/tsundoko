import { BlockList, isIP } from "node:net";
import type { Context, MiddlewareHandler } from "hono";
import { RateLimiterMemory, RateLimiterRes } from "rate-limiter-flexible";
import { apiError, httpStatus, millisecondsPerSecond, secondsPerMinute } from "./http";
import type { AuthEnv } from "../authApi";
import { MIMEType } from "node:util";
import { defineMiddleware } from "hono/handler";

const userAgent =
    "Mozilla/5.0 (compatible; tsundoko/1.0; +https://github.com/Robot-Inventor/tsundoko; purpose=link-preview; like-twitterbot)";

const parseContentType = (value?: string | null): MIMEType | null => {
    if (!value) {
        return null;
    }

    try {
        return new MIMEType(value);
    } catch {
        return null;
    }
};

const readCappedBody = async (body: ReadableStream<Uint8Array>, maxBytes: number): Promise<Buffer> => {
    const chunks: Uint8Array[] = [];
    let size = 0;

    for await (const chunk of body) {
        size += chunk.byteLength;

        if (size > maxBytes) {
            throw new Error("Response body exceeded its size limit");
        }

        chunks.push(chunk);
    }

    return Buffer.concat(chunks, size);
};

const rateLimitWindowSeconds = secondsPerMinute;

type RateLimitResult = { allowed: true } | { allowed: false; retryAfterSeconds: number };

type RateLimitKey = (context: Context<AuthEnv>) => string;

const userIdRateLimitKey: RateLimitKey = (context) => context.get("userId");

const createRateLimiter = ({ limit }: { limit: number }) => {
    const limiter = new RateLimiterMemory({ duration: rateLimitWindowSeconds, points: limit });

    return async (key: string): Promise<RateLimitResult> => {
        try {
            await limiter.consume(key);

            return {
                allowed: true
            };
        } catch (error) {
            if (!(error instanceof RateLimiterRes)) {
                throw error;
            }

            return {
                allowed: false,
                retryAfterSeconds: Math.ceil(error.msBeforeNext / millisecondsPerSecond)
            };
        }
    };
};

const rateLimitMiddleware = (
    consume: (key: string) => Promise<RateLimitResult>,
    key: RateLimitKey = userIdRateLimitKey
): MiddlewareHandler<AuthEnv> =>
    defineMiddleware<AuthEnv>(async (context, next) => {
        const result = await consume(key(context));

        if (!result.allowed) {
            context.header("Cache-Control", "no-store");
            context.header("Retry-After", String(result.retryAfterSeconds));

            return context.json(apiError("rateLimit"), httpStatus.tooManyRequests);
        }

        return next();
    });

const createRateLimit = ({ limit, key }: { limit: number; key?: RateLimitKey }): MiddlewareHandler<AuthEnv> =>
    rateLimitMiddleware(createRateLimiter({ limit }), key);

const bookmarkListLimiter = createRateLimiter({ limit: 60 });
const bookmarkWriteLimiter = createRateLimiter({ limit: 30 });
const tagListLimiter = createRateLimiter({ limit: 60 });
const tagWriteLimiter = createRateLimiter({ limit: 30 });
const mcpTokenLimiter = createRateLimiter({ limit: 120 });

const bookmarkListRateLimit = rateLimitMiddleware(bookmarkListLimiter);
const bookmarkWriteRateLimit = rateLimitMiddleware(bookmarkWriteLimiter);
const tagListRateLimit = rateLimitMiddleware(tagListLimiter);
const tagWriteRateLimit = rateLimitMiddleware(tagWriteLimiter);

const maxConcurrentOutboundFetches = 8;
const maxConcurrentPerKey = 4;
const maxConcurrentImageFetches = 16;
const maxConcurrentImagePerKey = 8;
const gateWindowSeconds = 60;

const createGate = (maxConcurrent: number, maxPerKey: number) => {
    const globalPool = new RateLimiterMemory({ duration: gateWindowSeconds, points: maxConcurrent });
    const perKeyPool = new RateLimiterMemory({ duration: gateWindowSeconds, points: maxPerKey });

    return async <T>(key: string, task: () => Promise<T>): Promise<T> => {
        try {
            await globalPool.consume("process");
        } catch (error) {
            await globalPool.reward("process");

            throw error;
        }

        try {
            await perKeyPool.consume(key);
        } catch (error) {
            await globalPool.reward("process");
            await perKeyPool.reward(key);

            throw error;
        }

        try {
            return await task();
        } finally {
            await globalPool.reward("process");
            await perKeyPool.reward(key);
        }
    };
};

const runOutbound = createGate(maxConcurrentOutboundFetches, maxConcurrentPerKey);
const runImageOutbound = createGate(maxConcurrentImageFetches, maxConcurrentImagePerKey);

const ipv4Family = 4;
const ipv6Family = 6;

const blockedIPv4Subnets = [
    ["0.0.0.0", "8"],
    ["10.0.0.0", "8"],
    ["100.64.0.0", "10"],
    ["127.0.0.0", "8"],
    ["169.254.0.0", "16"],
    ["172.16.0.0", "12"],
    ["192.0.0.0", "24"],
    ["192.0.2.0", "24"],
    ["192.88.99.0", "24"],
    ["192.168.0.0", "16"],
    ["198.18.0.0", "15"],
    ["198.51.100.0", "24"],
    ["203.0.113.0", "24"],
    ["224.0.0.0", "4"],
    ["240.0.0.0", "4"]
] as const;

const allowedIPv6Subnets = [["2000::", "3"]] as const;
const blockedIPv6Subnets = [
    ["2001::", "23"],
    ["2001:db8::", "32"],
    ["2002::", "16"],
    ["3fff::", "20"]
] as const;

const addSubnets = (
    list: BlockList,
    subnets: ReadonlyArray<readonly [string, string]>,
    family: "ipv4" | "ipv6"
): void => {
    for (const [network, prefix] of subnets) {
        list.addSubnet(network, Number(prefix), family);
    }
};

const blockedIPv4 = new BlockList();
const allowedIPv6 = new BlockList();
const blockedIPv6 = new BlockList();

addSubnets(blockedIPv4, blockedIPv4Subnets, "ipv4");
addSubnets(allowedIPv6, allowedIPv6Subnets, "ipv6");
addSubnets(blockedIPv6, blockedIPv6Subnets, "ipv6");

const isPublicAddress = (address: string): boolean => {
    const family = isIP(address);

    if (family === ipv4Family) {
        return !blockedIPv4.check(address, "ipv4");
    }

    if (family === ipv6Family) {
        return allowedIPv6.check(address, "ipv6") && !blockedIPv6.check(address, "ipv6");
    }

    return false;
};

export {
    bookmarkListLimiter,
    bookmarkListRateLimit,
    bookmarkWriteLimiter,
    bookmarkWriteRateLimit,
    createGate,
    createRateLimit,
    createRateLimiter,
    isPublicAddress,
    mcpTokenLimiter,
    parseContentType,
    RateLimiterRes,
    rateLimitMiddleware,
    type RateLimitResult,
    readCappedBody,
    runImageOutbound,
    runOutbound,
    tagListLimiter,
    tagListRateLimit,
    tagWriteLimiter,
    tagWriteRateLimit,
    userAgent
};
