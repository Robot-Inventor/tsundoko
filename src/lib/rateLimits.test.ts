import * as serverNetwork from "./serverNetwork";
import { Hono, type MiddlewareHandler } from "hono";
import { expect, it } from "vitest";
import type { AuthEnv } from "../authApi";

const tooManyRequests = 429;
const writeLimit = 30;
const readLimit = 60;

const buildApp = (middleware: MiddlewareHandler<AuthEnv>): Hono<AuthEnv> =>
    new Hono<AuthEnv>()
        .use("*", async (context, next) => {
            context.set("userId", context.req.header("x-user") ?? "user-a");

            return next();
        })
        .get("/", middleware, (context) => context.text("ok"));

const exhaust = async (limiter: (key: string) => Promise<unknown>, count: number): Promise<void> => {
    await Promise.all(Array.from({ length: count }, async () => limiter("user-a")));
};

it.each([
    ["write", [serverNetwork.bookmarkWriteLimiter, serverNetwork.bookmarkWriteRateLimit, writeLimit]],
    ["read", [serverNetwork.bookmarkListLimiter, serverNetwork.bookmarkListRateLimit, readLimit]]
] as const)("shares MCP %s consumption with REST middleware", async (_kind, [limiter, middleware, limit]) => {
    const app = buildApp(middleware);

    await exhaust(limiter, limit);

    expect((await app.request("/")).status).toBe(tooManyRequests);
});
