import type { Context, MiddlewareHandler } from "hono";
import { RateLimiterMemory, RateLimiterRes } from "rate-limiter-flexible";
import { millisecondsPerSecond, secondsPerMinute } from "./durations";
import type { AuthEnv } from "../authMiddleware";
import { apiError } from "./apiError";
import { defineMiddleware } from "hono/handler";
import { httpStatus } from "./httpStatus";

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

export { type RateLimitResult, createRateLimit, createRateLimiter, rateLimitMiddleware };
