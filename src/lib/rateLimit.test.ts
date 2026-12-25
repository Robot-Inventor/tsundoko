import { Hono, type MiddlewareHandler } from "hono";
import { createRateLimit, createRateLimiter, rateLimitMiddleware } from "./serverNetwork";
import { expect, it } from "vitest";
import type { AuthEnv } from "../authApi";

const requestLimit = 2;
const ok = 200;
const tooManyRequests = 429;

const buildApp = (
    middleware: MiddlewareHandler<AuthEnv> = rateLimitMiddleware(createRateLimiter({ limit: requestLimit }))
): Hono<AuthEnv> =>
    new Hono<AuthEnv>()
        .use("*", async (context, next) => {
            context.set("userId", context.req.header("x-user") ?? "user-a");

            return next();
        })
        .use("*", middleware)
        .get("/", (context) => context.text("ok"));

const requestWith = async (app: Hono<AuthEnv>, header: string, value: string): Promise<Response> =>
    app.request("/", { headers: new Headers({ [header]: value }) });

it("answers over-limit requests with 429, Retry-After and no-store", async () => {
    const app = buildApp();

    await requestWith(app, "x-user", "user-a");
    await requestWith(app, "x-user", "user-a");

    const limited = await requestWith(app, "x-user", "user-a");

    expect(limited.status).toBe(tooManyRequests);
    expect(limited.headers.get("retry-after")).toBe("60");
    expect(limited.headers.get("cache-control")).toBe("no-store");
});

it("uses a supplied key, giving each client its own budget", async () => {
    const app = buildApp(
        createRateLimit({
            key: (context) => context.req.header("x-forwarded-for") ?? "unknown",
            limit: requestLimit
        })
    );

    await requestWith(app, "x-forwarded-for", "203.0.113.1");
    await requestWith(app, "x-forwarded-for", "203.0.113.1");

    expect((await requestWith(app, "x-forwarded-for", "203.0.113.1")).status).toBe(tooManyRequests);
    expect((await requestWith(app, "x-forwarded-for", "203.0.113.2")).status).toBe(ok);
});
