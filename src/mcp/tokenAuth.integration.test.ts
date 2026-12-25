import { expect, it } from "vitest";
import type { McpAuthOutcome } from "./tokenAuth";
import { apikey } from "../db/auth-schema";
import { eq } from "drizzle-orm";
import { httpStatus } from "../lib/http";
import { setupTestDatabase } from "../db/testDatabase";

const userId = "user-a";
const tokenLimit = 120;

setupTestDatabase([userId]);

const createToken = async (): Promise<{ id: string; key: string }> => {
    const { auth } = await import("../lib/auth");

    return auth.api.createApiKey({
        body: {
            name: "test",
            permissions: {
                bookmarks: ["read"]
            },
            userId
        }
    });
};

const authenticate = async (token: string): Promise<McpAuthOutcome> =>
    (await import("./tokenAuth")).authenticateMcpToken(
        new Request("http://localhost:3300/api/mcp", { headers: [["authorization", `Bearer ${token}`]] })
    );

it("authenticates a valid bearer token", async () => {
    const { key } = await createToken();

    expect(await authenticate(key)).toMatchObject({
        identity: {
            permissions: {
                bookmarks: ["read"]
            },
            userId
        },
        status: "authenticated"
    });
});

it("rejects an unknown token", async () => {
    expect((await authenticate("unknown")).status).toBe("unauthorized");
});

it("limits one token to 120 authenticated requests per minute", async () => {
    const { key } = await createToken();
    const outcomes = await Promise.all(Array.from({ length: tokenLimit }, () => authenticate(key)));

    expect(outcomes.every((outcome) => outcome.status === "authenticated")).toBe(true);
    expect((await authenticate(key)).status).toBe("rateLimited");
});

it("stops accepting a revoked token", async () => {
    const { id, key } = await createToken();
    const { db } = await import("../db");
    await db.delete(apikey).where(eq(apikey.id, id));

    expect((await authenticate(key)).status).toBe("unauthorized");
});

it("serves an authenticated request and marks it no-store", async () => {
    const { mcpApi } = await import("../mcpApi");
    const { key } = await createToken();
    const response = await mcpApi.request("/api/mcp", {
        body: `{"id":1,"jsonrpc":"2.0","method":"tools/list"}`,
        headers: [
            ["accept", "application/json, text/event-stream"],
            ["authorization", `Bearer ${key}`],
            ["content-type", "application/json"],
            ["host", "localhost:3300"]
        ],
        method: "POST"
    });

    expect(response.status).toBe(httpStatus.ok);
    expect(response.headers.get("cache-control")).toBe("no-store");
});

it.each([
    ["rejects a request without a token", "localhost:3300", httpStatus.unauthorized],
    ["rejects an unexpected host", "evil.example", httpStatus.forbidden]
] as const)("%s", async (_description, host, status) => {
    const { mcpApi } = await import("../mcpApi");
    const response = await mcpApi.request("/api/mcp", { headers: [["host", host]] });

    expect(response.status).toBe(status);
});
