import { describe, expect, it, vi } from "vitest";
import type { AuthEnv } from "./authMiddleware";
import { Hono } from "hono";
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
const createdStatus = 201;
const forbiddenStatus = 403;
const noContentStatus = 204;
const unauthorizedStatus = 401;
const notFoundStatus = 404;
const millisecondsPerSecond = 1000;
const secondsPerMinute = 60;
const staleSigninMinutes = 16;

const createdTokenResponse = type({
    createdAt: "string",
    expiresAt: "string | null",
    id: "string",
    lastRequest: "string | null",
    name: "string | null",
    permissions: tokenPermissions,
    start: "string | null",
    token: "string"
});

const tokenListResponse = type({
    createdAt: "string",
    expiresAt: "string | null",
    id: "string",
    lastRequest: "string | null",
    name: "string | null",
    permissions: tokenPermissions,
    start: "string | null"
}).array();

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

const requestServer = async (path: string, init: RequestInit): Promise<Response> => {
    const { default: server } = await import("./server");

    return server.fetch(new Request(`http://localhost:3300${path}`, init));
};

const createToken = async (app: Hono<AuthEnv>): Promise<typeof createdTokenResponse.infer> => {
    const response = await app.request("/api/tokens", {
        body: JSON.stringify({
            expiresInDays: 30,
            name: "Test token",
            permissions: {
                bookmarks: ["read", "write"]
            }
        }),
        headers: {
            "content-type": "application/json"
        },
        method: "POST"
    });

    const parsed = createdTokenResponse(await response.json());

    if (response.status !== createdStatus || parsed instanceof type.errors) {
        throw new Error("Token was not created.");
    }

    return parsed;
};

describe("token API", () => {
    it("creates, lists, and revokes a token", async () => {
        const app = await buildApp();
        const created = await createToken(app);

        expect(created.token.startsWith("tsd_")).toBe(true);
        expect(created.permissions).toEqual({ bookmarks: ["read", "write"] });

        const listResponse = await app.request("/api/tokens");
        const listed = tokenListResponse(await listResponse.json());

        if (listed instanceof type.errors) {
            throw new Error("Token list was invalid.");
        }

        expect(listed.map((token) => token.id)).toContain(created.id);

        const { authenticateMcpToken } = await import("./mcp/tokenAuth");
        const before = await authenticateMcpToken(
            new Request("http://localhost:3300/api/mcp", {
                headers: {
                    authorization: `Bearer ${created.token}`
                }
            })
        );

        expect(before.status).toBe("authenticated");

        const deleteResponse = await app.request(`/api/tokens/${created.id}`, { method: "DELETE" });

        expect(deleteResponse.status).toBe(noContentStatus);

        const after = await authenticateMcpToken(
            new Request("http://localhost:3300/api/mcp", {
                headers: {
                    authorization: `Bearer ${created.token}`
                }
            })
        );

        expect(after.status).toBe("unauthorized");
    });

    it("keeps one user's token hidden from another", async () => {
        const ownerApp = await buildApp();
        const created = await createToken(ownerApp);
        const strangerApp = await buildApp(otherUserId);

        const listResponse = await strangerApp.request("/api/tokens");
        const listed = tokenListResponse(await listResponse.json());

        if (listed instanceof type.errors) {
            throw new Error("Token list was invalid.");
        }

        expect(listed.map((token) => token.id)).not.toContain(created.id);

        const deleteResponse = await strangerApp.request(`/api/tokens/${created.id}`, { method: "DELETE" });

        expect(deleteResponse.status).toBe(notFoundStatus);
    });
});

describe("token issuance freshness", () => {
    it("rejects token creation when the sign-in is stale", async () => {
        const staleApp = await buildApp(
            userId,
            new Date(Date.now() - staleSigninMinutes * secondsPerMinute * millisecondsPerSecond)
        );

        const parseList = async (): Promise<string[]> => {
            const response = await staleApp.request("/api/tokens");
            const listed = tokenListResponse(await response.json());

            if (listed instanceof type.errors) {
                throw new Error("Token list was invalid.");
            }

            return listed.map((token) => token.id);
        };

        const idsBefore = await parseList();
        const response = await staleApp.request("/api/tokens", {
            body: JSON.stringify({
                expiresInDays: 30,
                name: "Test token",
                permissions: {
                    bookmarks: ["read", "write"]
                }
            }),
            headers: {
                "content-type": "application/json"
            },
            method: "POST"
        });

        expect(response.status).toBe(forbiddenStatus);
        expect(await response.json()).toMatchObject({
            error: {
                code: "token.reauthenticate"
            }
        });

        expect(await parseList()).toEqual(idsBefore);
    });
});

describe("token route authentication", () => {
    it("rejects an unauthenticated token request through the composed server", async () => {
        const response = await requestServer("/api/tokens", {
            body: JSON.stringify({
                expiresInDays: 30,
                name: "No session",
                permissions: {
                    bookmarks: ["read"]
                }
            }),
            headers: {
                "content-type": "application/json"
            },
            method: "POST"
        });

        expect(response.status).toBe(unauthorizedStatus);
    });
});
