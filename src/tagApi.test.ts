import { expect, it, vi } from "vitest";
import type { AuthEnv } from "./authApi";
import { Hono } from "hono";
import { httpStatus } from "./lib/http";

vi.mock("./appServer", () => ({
    serveAppAssets: async (_context: unknown, next: () => Promise<void>): Promise<void> => next(),
    serveShareGate: async (_context: unknown, next: () => Promise<void>): Promise<void> => next(),
    serveStartApp:
        () =>
        async (_context: unknown, next: () => Promise<void>): Promise<void> =>
            next()
}));

const maxRuleCount = 20;
const oversizedValueLength = 20_000;
const maxRuleValueLength = 1000;
const oversizedRuleCount = 200;
const requestSizeTestTimeoutMs = 15_000;
const tagPath = "/api/tags/00000000-0000-4000-8000-000000000000";

process.env.BETTER_AUTH_SECRET = "test-secret-at-least-thirty-two-characters";
process.env.BETTER_AUTH_URL = "http://localhost:3300";
process.env.DATABASE_URL = "postgresql://user:password@127.0.0.1:5432/test";

vi.resetModules();
const { default: server } = await import("./server");
const { tagApi } = await import("./tagApi");

const signedInTagApi = new Hono<AuthEnv>()
    .use("*", async (context, next) => {
        context.set("userId", "tag-size-limit-user");
        await next();
    })
    .route("/", tagApi);

const buildRule = (operator: string): Record<string, string> => ({
    field: "content",
    logic: "and",
    operator,
    value: "x".repeat(maxRuleValueLength)
});

const requestSignedIn = async (path: string, method: string, body: string): Promise<Response> =>
    signedInTagApi.request(path, {
        body,
        headers: [["content-type", "application/json"]],
        method
    });

const requestTag = async (init: RequestInit): Promise<Response> =>
    server.fetch(new Request(`http://localhost${tagPath}`, init));

it("rejects a tag update without a session", async () => {
    const response = await requestTag({
        body: JSON.stringify({ color: "#30a46c", name: "Renamed" }),
        headers: [["content-type", "application/json"]],
        method: "PATCH"
    });

    expect(response.status).toBe(httpStatus.unauthorized);
});

it("rejects a tag deletion without a session", async () => {
    expect((await requestTag({ method: "DELETE" })).status).toBe(httpStatus.unauthorized);
});

const rulesBody = (count: number, operator: string): string =>
    JSON.stringify({ rules: Array.from({ length: count }, () => buildRule(operator)) });

const oversizedRules = rulesBody(oversizedRuleCount, "notContains");
const maxRules = rulesBody(maxRuleCount, "matches");
const oversizedUpdate = JSON.stringify({ color: "#30a46c", name: "x".repeat(oversizedValueLength) });

const updateRequest = (): Promise<Response> => requestSignedIn(tagPath, "PATCH", oversizedUpdate);
const oversizedRulesRequest = (): Promise<Response> => requestSignedIn(`${tagPath}/rules`, "PUT", oversizedRules);
const maxRulesRequest = (): Promise<Response> => requestSignedIn(`${tagPath}/rules`, "PUT", maxRules);

it.each([
    ["rejects an oversized tag update body", updateRequest, httpStatus.payloadTooLarge, "tag.tooLong"],
    ["rejects an oversized tag rules body", oversizedRulesRequest, httpStatus.payloadTooLarge, "tagRule.tooLong"],
    ["passes the maximum tag rules body", maxRulesRequest, httpStatus.badRequest, "tagRule.invalid"]
] as const)("%s", { timeout: requestSizeTestTimeoutMs }, async (...testCase) => {
    const [_description, request, status, code] = testCase;
    // The disallowed operator proves the maximum-size body passed the size limit and was parsed.
    const response = await request();

    expect(response.status).toBe(status);
    expect(await response.json()).toHaveProperty("error.code", code);
});
