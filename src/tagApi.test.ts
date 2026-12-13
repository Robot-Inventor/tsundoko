import { describe, expect, it, vi } from "vitest";
import type { AuthEnv } from "./authMiddleware";
import { Hono } from "hono";

vi.mock("./spaStatic", () => ({
    serveAppAssets: async (_context: unknown, next: () => Promise<void>): Promise<void> => next(),
    serveAppHtml: async (_context: unknown, next: () => Promise<void>): Promise<void> => next(),
    serveShareGate: async (_context: unknown, next: () => Promise<void>): Promise<void> => next()
}));

const badRequest = 400;
const payloadTooLarge = 413;
const unauthorized = 401;
const oversizedValueLength = 20_000;
const maxRuleCount = 20;
const maxRuleValueLength = 1000;
const oversizedRuleCount = 200;
const requestSizeTestTimeoutMs = 15_000;
const tagId = "00000000-0000-4000-8000-000000000000";
const tagUrl = `http://localhost/api/tags/${tagId}`;

process.env.BETTER_AUTH_SECRET = "test-secret-at-least-thirty-two-characters";
process.env.BETTER_AUTH_URL = "http://localhost:3300";
process.env.DATABASE_URL = "postgresql://user:password@127.0.0.1:5432/test";

vi.resetModules();
const { default: server } = await import("./server");
const { tagApi } = await import("./tagApi");

const signedInTagApi = new Hono<AuthEnv>();

signedInTagApi.use("*", async (context, next) => {
    context.set("userId", "tag-size-limit-user");
    await next();
});

signedInTagApi.route("/", tagApi);

const requestTag = async (init: RequestInit): Promise<Response> => server.fetch(new Request(tagUrl, init));

const requestTagUpdate = async (body: string): Promise<Response> =>
    signedInTagApi.request(`/api/tags/${tagId}`, {
        body,
        headers: {
            "content-type": "application/json"
        },
        method: "PATCH"
    });

const requestTagRules = async (body: string): Promise<Response> =>
    signedInTagApi.request(`/api/tags/${tagId}/rules`, {
        body,
        headers: {
            "content-type": "application/json"
        },
        method: "PUT"
    });

const buildRule = (operator: string): Record<string, string> => ({
    field: "content",
    logic: "and",
    operator,
    value: "x".repeat(maxRuleValueLength)
});

describe("tag mutation authentication", () => {
    it("rejects a tag update without a session", async () => {
        const response = await requestTag({
            body: JSON.stringify({ color: "#30a46c", name: "Renamed" }),
            headers: {
                "content-type": "application/json"
            },
            method: "PATCH"
        });

        expect(response.status).toBe(unauthorized);
    });

    it("rejects a tag deletion without a session", async () => {
        const response = await requestTag({
            method: "DELETE"
        });

        expect(response.status).toBe(unauthorized);
    });
});

describe("tag write request size limits", () => {
    it(
        "rejects a tag update body larger than the limit before parsing it",
        async () => {
            const response = await requestTagUpdate(
                JSON.stringify({ color: "#30a46c", name: "x".repeat(oversizedValueLength) })
            );

            expect(response.status).toBe(payloadTooLarge);
            expect(await response.json()).toMatchObject({
                error: {
                    code: "tag.tooLong"
                }
            });
        },
        requestSizeTestTimeoutMs
    );

    it(
        "rejects a tag rules body larger than the limit before parsing it",
        async () => {
            const response = await requestTagRules(
                JSON.stringify({
                    rules: Array.from({ length: oversizedRuleCount }, () => buildRule("notContains"))
                })
            );

            expect(response.status).toBe(payloadTooLarge);
            expect(await response.json()).toMatchObject({
                error: {
                    code: "tagRule.tooLong"
                }
            });
        },
        requestSizeTestTimeoutMs
    );

    it(
        "passes the size limit for a tag rules body at the specification maximum",
        async () => {
            const response = await requestTagRules(
                JSON.stringify({
                    rules: Array.from({ length: maxRuleCount }, () => buildRule("matches"))
                })
            );

            // The disallowed operator stops the request at validation before the database,
            // proving that the body passed the size limit and was fully parsed.
            expect(response.status).toBe(badRequest);
            expect(await response.json()).toMatchObject({
                error: {
                    code: "tagRule.invalid"
                }
            });
        },
        requestSizeTestTimeoutMs
    );
});
