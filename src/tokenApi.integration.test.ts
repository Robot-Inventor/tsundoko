import { expect, it, vi } from "vitest";
import type { AuthEnv } from "./authApi";
import { Hono } from "hono";
import type { McpAuthOutcome } from "./mcp/tokenAuth";
import { httpStatus } from "./lib/http";
import { setupTestDatabase } from "./db/testDatabase";
import { tokenPermissions } from "./lib/tokenPermissions";
import { type } from "arktype";

vi.mock("./appServer", () => ({
    serveAppAssets: async (_context: unknown, next: () => Promise<void>): Promise<void> => next(),
    serveShareGate: async (_context: unknown, next: () => Promise<void>): Promise<void> => next(),
    serveStartApp:
        () =>
        async (_context: unknown, next: () => Promise<void>): Promise<void> =>
            next()
}));

const userId = "user-a";
const otherUserId = "user-b";
const staleSignInMilliseconds = 960_000;
const tokenFields = {
    createdAt: "string",
    expiresAt: "string | null",
    id: "string",
    lastRequest: "string | null",
    name: "string | null",
    permissions: tokenPermissions,
    start: "string | null"
} as const;

const tokenResponse = type(tokenFields);
const createdTokenResponse = type({ ...tokenFields, token: "string" });
const tokenListResponse = tokenResponse.array();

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

const listTokens = async (app: Hono<AuthEnv>): Promise<typeof tokenListResponse.infer> =>
    tokenListResponse.assert(await (await app.request("/api/tokens")).json());

const listTokenIds = async (app: Hono<AuthEnv>): Promise<string[]> => (await listTokens(app)).map((token) => token.id);

const patchToken = async (app: Hono<AuthEnv>, id: string, body: string): Promise<Response> =>
    app.request(`/api/tokens/${id}`, {
        body,
        headers: [["content-type", "application/json"]],
        method: "PATCH"
    });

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

it("updates a token's name and permissions", async () => {
    const app = await buildApp();
    const created = await createToken(app);

    const response = await patchToken(
        app,
        created.id,
        `{"name":"Renamed token","permissions":{"bookmarks":["delete"]}}`
    );

    expect(response.status).toBe(httpStatus.ok);
    const updated = tokenResponse.assert(await response.json());
    expect(updated.name).toBe("Renamed token");
    expect(updated.permissions).toEqual({ bookmarks: ["read", "delete"] });
    expect(updated.expiresAt).toBe(created.expiresAt);
    expect(await listTokens(app)).toContainEqual(
        expect.objectContaining({
            id: created.id,
            name: "Renamed token",
            permissions: {
                bookmarks: ["read", "delete"]
            }
        })
    );
});

it("rejects an invalid token update", async () => {
    const app = await buildApp();
    const created = await createToken(app);
    const response = await patchToken(app, created.id, `{"name":"Renamed token","permissions":{"bookmarks":[]}}`);

    expect(response.status).toBe(httpStatus.badRequest);
    expect(await response.json()).toHaveProperty("error.code", "token.invalid");
    expect(await listTokens(app)).toContainEqual(expect.objectContaining({ id: created.id, name: "Test token" }));
});

it("keeps one user's token hidden from another", async () => {
    const created = await createToken(await buildApp());
    const strangerApp = await buildApp(otherUserId);

    expect(await listTokenIds(strangerApp)).not.toContain(created.id);

    const updateResponse = await patchToken(
        strangerApp,
        created.id,
        `{"name":"Stolen token","permissions":{"bookmarks":["write"]}}`
    );

    expect(updateResponse.status).toBe(httpStatus.notFound);
    expect(await listTokens(strangerApp)).not.toContainEqual(expect.objectContaining({ name: "Stolen token" }));

    const deleteResponse = await strangerApp.request(`/api/tokens/${created.id}`, { method: "DELETE" });

    expect(deleteResponse.status).toBe(httpStatus.notFound);
});

it("rejects token creation when the sign-in is stale", async () => {
    const staleApp = await buildApp(userId, new Date(Date.now() - staleSignInMilliseconds));
    const idsBefore = await listTokenIds(staleApp);

    const response = await postToken(staleApp, testTokenBody);

    expect(response.status).toBe(httpStatus.forbidden);
    expect(await response.json()).toHaveProperty("error.code", "token.reauthenticate");

    expect(await listTokenIds(staleApp)).toEqual(idsBefore);
});

it("rejects token updates when the sign-in is stale", async () => {
    const app = await buildApp();
    const created = await createToken(app);
    const staleApp = await buildApp(userId, new Date(Date.now() - staleSignInMilliseconds));

    const response = await patchToken(
        staleApp,
        created.id,
        `{"name":"Renamed token","permissions":{"bookmarks":["read","write"]}}`
    );

    expect(response.status).toBe(httpStatus.forbidden);
    expect(await response.json()).toHaveProperty("error.code", "token.reauthenticate");
    expect(await listTokens(app)).toContainEqual(expect.objectContaining({ id: created.id, name: "Test token" }));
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
