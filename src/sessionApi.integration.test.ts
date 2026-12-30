import { beforeEach, expect, it, vi } from "vitest";
import type { AuthEnv } from "./authApi";
import { Hono } from "hono";
import { httpStatus } from "./lib/http";
import { session } from "./db/auth-schema";
import { setupTestDatabase } from "./db/testDatabase";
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
const currentToken = "token-current";
const millisecondsPerSecond = 1000;
const expiryMilliseconds = 604_800_000;
const staleSignInMilliseconds = 960_000;
const sessionsInStaleWindow = 2;

const sessionList = type({
    createdAt: "string",
    current: "boolean",
    id: "string",
    ipAddress: "string | null",
    updatedAt: "string",
    userAgent: "string | null"
}).array();

const database = setupTestDatabase([userId, otherUserId]);

beforeEach(async () => {
    await database().delete(session);
});

interface SessionSeed {
    updatedAt?: Date;
    userAgent?: string | null;
    userId?: string;
}

const insertSession = async (id: string, token: string, seed: SessionSeed = {}): Promise<void> => {
    await database()
        .insert(session)
        .values({
            expiresAt: new Date(Date.now() + expiryMilliseconds),
            id,
            ipAddress: "203.0.113.10",
            token,
            updatedAt: seed.updatedAt ?? new Date(),
            userAgent: seed.userAgent ?? null,
            userId: seed.userId ?? userId
        });
};

const buildApp = async (owner = userId, sessionStartedAt = new Date()): Promise<Hono<AuthEnv>> => {
    const { sessionApi } = await import("./sessionApi");

    return new Hono<AuthEnv>()
        .use("*", async (context, next) => {
            context.set("sessionStartedAt", sessionStartedAt);
            context.set("sessionToken", currentToken);
            context.set("userId", owner);

            return next();
        })
        .route("/", sessionApi);
};

const listSessions = async (app: Hono<AuthEnv>): Promise<typeof sessionList.infer> => {
    const response = await app.request("/api/sessions");
    if (response.status !== httpStatus.ok) throw new Error("Session list request failed.");

    return sessionList.assert(await response.json());
};

it("lists the user's sessions, marks the current one, and never exposes tokens", async () => {
    const recent = new Date(Date.now() - millisecondsPerSecond);
    await insertSession("session-1", currentToken, { updatedAt: recent, userAgent: "Chrome" });
    await insertSession("session-2", "token-lost", { userAgent: "Safari" });
    await insertSession("session-3", "token-stranger", { userId: otherUserId });

    const app = await buildApp();
    const response = await app.request("/api/sessions");
    const rawList = (await response.json()) as Array<Record<string, unknown>>;
    const listed = sessionList.assert(rawList);

    expect(response.status).toBe(httpStatus.ok);
    expect(rawList.some((entry) => Object.hasOwn(entry, "token"))).toBe(false);
    expect(listed.map((entry) => entry.id)).toEqual(["session-1", "session-2"]);
    expect(listed.find((entry) => entry.id === "session-1")?.current).toBe(true);
    expect(listed.every((entry) => entry.id !== "session-3")).toBe(true);
});

it("revokes a session but keeps the current one signed in", async () => {
    await insertSession("session-1", currentToken);
    await insertSession("session-2", "token-lost");

    const app = await buildApp();
    expect((await app.request("/api/sessions/session-2", { method: "DELETE" })).status).toBe(httpStatus.noContent);

    const listed = await listSessions(app);

    expect(listed.map((entry) => entry.id)).toEqual(["session-1"]);
    expect(listed[0]?.current).toBe(true);
});

it("returns 404 when the session belongs to another user", async () => {
    await insertSession("session-1", currentToken);
    await insertSession("session-9", "token-stranger", { userId: otherUserId });

    const strangerApp = await buildApp(otherUserId);
    expect((await strangerApp.request("/api/sessions/session-1", { method: "DELETE" })).status).toBe(
        httpStatus.notFound
    );

    const listed = await listSessions(await buildApp());

    expect(listed.map((entry) => entry.id)).toEqual(["session-1"]);
});

it("rejects revocation when the sign-in is stale", async () => {
    await insertSession("session-1", currentToken);
    await insertSession("session-2", "token-lost");

    const staleApp = await buildApp(userId, new Date(Date.now() - staleSignInMilliseconds));
    const deleteResponse = await staleApp.request("/api/sessions/session-2", { method: "DELETE" });

    expect(deleteResponse.status).toBe(httpStatus.forbidden);
    expect(await deleteResponse.json()).toHaveProperty("error.code", "session.reauthenticate");

    const listed = await listSessions(await buildApp());

    expect(listed).toHaveLength(sessionsInStaleWindow);
});

it("revokes all sessions except the current one across devices", async () => {
    await insertSession("session-1", currentToken);
    await insertSession("session-2", "token-lost-phone");
    await insertSession("session-3", "token-lost-tablet");
    await insertSession("session-4", "token-stranger", { userId: otherUserId });

    const app = await buildApp();
    expect((await app.request("/api/sessions/others", { method: "DELETE" })).status).toBe(httpStatus.noContent);

    const listed = await listSessions(app);

    expect(listed.map((entry) => entry.id)).toEqual(["session-1"]);

    const strangerList = await listSessions(await buildApp(otherUserId));

    expect(strangerList.map((entry) => entry.id)).toEqual(["session-4"]);
});

it("rejects an unauthenticated session request through the composed server", async () => {
    const { default: server } = await import("./server");

    const response = await server.fetch(new Request("http://localhost:3300/api/sessions", { method: "GET" }));

    expect(response.status).toBe(httpStatus.unauthorized);
});
