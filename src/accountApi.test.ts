import { beforeAll, describe, expect, it, vi } from "vitest";
import type { AuthEnv } from "./authApi";
import { Hono } from "hono";
import { httpStatus } from "./lib/http";

const avatarRequestLimit = 10;
const requestSizeTestTimeoutMs = 15_000;
const oversizedValueLength = 20_000;
const oversizedSortBy = "x".repeat(oversizedValueLength);
const invalidAvatar = Buffer.from("not an image");

beforeAll(() => {
    process.env.BETTER_AUTH_SECRET = "test-secret-at-least-thirty-two-characters";
    process.env.BETTER_AUTH_URL = "http://localhost:3300";
    process.env.DATABASE_URL = "postgresql://user:password@127.0.0.1:5432/test";

    vi.resetModules();
});

describe("PATCH /api/me", () => {
    it("rejects a body larger than the limit before parsing it", { timeout: requestSizeTestTimeoutMs }, async () => {
        const { accountApi } = await import("./accountApi");
        const response = await accountApi.request("/api/me", {
            body: JSON.stringify({ sortByActive: oversizedSortBy }),
            headers: [["content-type", "application/json"]],
            method: "PATCH"
        });

        expect(response.status).toBe(httpStatus.payloadTooLarge);
        expect(await response.json()).toHaveProperty("error.code", "auth.tooLong");
    });
});

describe("avatar upload rate limit", () => {
    it("answers requests beyond the limit with 429", async () => {
        vi.resetModules();
        const { accountApi } = await import("./accountApi");
        const app = new Hono<AuthEnv>()
            .use("*", async (context, next) => {
                context.set("sessionStartedAt", new Date());
                context.set("userId", "avatar-rate-user");
                await next();
            })
            .route("/", accountApi);

        const postInvalidAvatar = async (): Promise<Response> =>
            app.request("/api/me/avatar", {
                body: invalidAvatar,
                headers: [["content-type", "image/png"]],
                method: "POST"
            });

        for (let index = 0; index < avatarRequestLimit; index++) {
            // oxlint-disable-next-line no-await-in-loop
            await postInvalidAvatar();
        }

        expect((await postInvalidAvatar()).status).toBe(httpStatus.tooManyRequests);
    });
});
