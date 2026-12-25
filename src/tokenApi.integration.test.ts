import { expect, it, vi } from "vitest";
import type { AuthEnv } from "./authApi";
import { Hono } from "hono";
import type { McpAuthOutcome } from "./mcp/tokenAuth";
import { httpStatus } from "./lib/http";
import { setupTestDatabase } from "./db/testDatabase";
import { tokenPermissions } from "./lib/tokenPermissions";
import { type } from "arktype";

vi.mock("./spaStatic", () => ({
    serveAppAssets: async (_context: unknown, next: () => Promise<void>): Promise<void> => next(),
    serveAppHtml: async (_context: unknown, next: () => Promise<void>): Promise<void> => next(),
    serveShareGate: async (_context: unknown, next: () => Promise<void>): Promise<void> => next()
}));

const userId = "user-a";
const otherUserId = "user-b";
const staleSigninMilliseconds = 960_000;
const tokenFields = {
    createdAt: "string",
    expiresAt: "string | null",
    id: "string",
    lastRequest: "string | null",
    name: "string | null",
    permissions: tokenPermissions,
    start: "string | null"
} as const;

const createdTokenResponse = type({ ...tokenFields, token: "string" });
const tokenListResponse = type(tokenFields).array();

setupTestDatabase([userId, otherUserId]);

const buildApp = async (owner = userId, sessionStartedAt = new Date()): Promise<Hono<AuthEnv>> => {
    const { tokenApi } = await import("./tokenApi");

    return new Hono<AuthEnv>()
        .use("*", async (context, next) => {
            context.set("sessionStartedAt", sessionStartedAt);
            context.set("userId", owner);

            return next();
        })
        .route("/", tokenApi);
};

const testTokenBody = `{"expiresInDays":30,"name":"Test token","permissions":{"bookmarks":["read","write"]}}`;
const noSessionBody = `{"expiresInDays":30,"name":"No session","permissions":{"bookmarks":["read"]}}`;

const postToken = async (app: Hono<AuthEnv>, body: string): Promise<Response> =>
    app.request("/api/tokens", {
        body,
        headers: [["content-type", "application/json"]],
        method: "POST"
    });

const createToken = async (app: Hono<AuthEnv>): Promise<typeof createdTokenResponse.infer> => {
    const response = await postToken(app, testTokenBody);
    if (response.status !== httpStatus.created) throw new Error("Token was not created.");

    return createdTokenResponse.assert(await response.json());
};

const listTokenIds = async (app: Hono<AuthEnv>): Promise<string[]> =>
    tokenListResponse.assert(await (await app.request("/api/tokens")).json()).map((token) => token.id);

const authenticate = async (token: string): Promise<McpAuthOutcome> =>
    (await import("./mcp/tokenAuth")).authenticateMcpToken(
        new Request("http://localhost:3300/api/mcp", { headers: [["authorization", `Bearer ${token}`]] })
    );

it("creates, lists, and revokes a token", async () => {
    const app = await buildApp();
    const created = await createToken(app);

    expect(created.token.startsWith("tsd_")).toBe(true);
    expect(created.permissions).toEqual({ bookmarks: ["read", "write"] });
    expect(await listTokenIds(app)).toContain(created.id);
    expect((await authenticate(created.token)).status).toBe("authenticated");

    const deleteResponse = await app.request(`/api/tokens/${created.id}`, { method: "DELETE" });

    expect(deleteResponse.status).toBe(httpStatus.noContent);
    expect((await authenticate(created.token)).status).toBe("unauthorized");
});

it("keeps one user's token hidden from another", async () => {
    const created = await createToken(await buildApp());
    const strangerApp = await buildApp(otherUserId);

    expect(await listTokenIds(strangerApp)).not.toContain(created.id);

    const deleteResponse = await strangerApp.request(`/api/tokens/${created.id}`, { method: "DELETE" });

    expect(deleteResponse.status).toBe(httpStatus.notFound);
});

it("rejects token creation when the sign-in is stale", async () => {
    const staleApp = await buildApp(userId, new Date(Date.now() - staleSigninMilliseconds));
    const idsBefore = await listTokenIds(staleApp);

    const response = await postToken(staleApp, testTokenBody);

    expect(response.status).toBe(httpStatus.forbidden);
    expect(await response.json()).toHaveProperty("error.code", "token.reauthenticate");

    expect(await listTokenIds(staleApp)).toEqual(idsBefore);
});

it("rejects an unauthenticated token request through the composed server", async () => {
    const { default: server } = await import("./server");

    const response = await server.fetch(
        new Request("http://localhost:3300/api/tokens", {
            body: noSessionBody,
            headers: [["content-type", "application/json"]],
            method: "POST"
        })
    );

    expect(response.status).toBe(httpStatus.unauthorized);
});
