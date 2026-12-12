import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthEnv } from "./authMiddleware";
import { Hono } from "hono";
import { session } from "./db/auth-schema";
import { setupTestDatabase } from "./db/testDatabase";
import { type } from "arktype";

vi.mock("./spaStatic", () => ({
    serveAppAssets: async (_context: unknown, next: () => Promise<void>): Promise<void> => next(),
    serveAppHtml: async (_context: unknown, next: () => Promise<void>): Promise<void> => next(),
    serveShareGate: async (_context: unknown, next: () => Promise<void>): Promise<void> => next()
}));

const userId = "user-a";
const otherUserId = "user-b";
const currentToken = "token-current";
const forbiddenStatus = 403;
const okStatus = 200;
const noContentStatus = 204;
const notFoundStatus = 404;
const unauthorizedStatus = 401;
const millisecondsPerSecond = 1000;
const secondsPerMinute = 60;
const minutesPerHour = 60;
const hoursPerDay = 24;
const expiryDays = 7;
const staleSigninMinutes = 16;
const sessionsInStaleWindow = 2;
const millisecondsPerDay = hoursPerDay * minutesPerHour * secondsPerMinute * millisecondsPerSecond;

const sessionSummary = type({
    createdAt: "string",
    current: "boolean",
    id: "string",
    ipAddress: "string | null",
    updatedAt: "string",
    userAgent: "string | null"
});

const sessionList = sessionSummary.array();

type SessionSummaryList = typeof sessionList.infer;

const database = setupTestDatabase([userId, otherUserId]);

// Each test seeds fixed primary keys and asserts exact list contents, so the table starts empty.
beforeEach(async () => {
    await database().delete(session);
});

const insertSession = async ({
    id,
    token,
    updatedAt = new Date(),
    userAgent = null,
    userId: owner
}: {
    id: string;
    token: string;
    updatedAt?: Date;
    userAgent?: string | null;
    userId: string;
}): Promise<void> => {
    await database()
        .insert(session)
        .values({
            createdAt: new Date(),
            expiresAt: new Date(Date.now() + expiryDays * millisecondsPerDay),
            id,
            ipAddress: "203.0.113.10",
            token,
            updatedAt,
            userAgent,
            userId: owner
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

const parseSessionList = (body: unknown): SessionSummaryList => {
    const parsed = sessionList(body);

    if (parsed instanceof type.errors) {
        throw new Error("Session list was invalid.");
    }

    return parsed;
};

const listSessions = async (app: Hono<AuthEnv>): Promise<SessionSummaryList> => {
    const response = await app.request("/api/sessions");

    if (response.status !== okStatus) {
        throw new Error("Session list request failed.");
    }

    return parseSessionList(await response.json());
};

const requestServer = async (path: string, init: RequestInit): Promise<Response> => {
    const { default: server } = await import("./server");

    return server.fetch(new Request(`http://localhost:3300${path}`, init));
};

describe("session listing", () => {
    it("lists the user's sessions, marks the current one, and never exposes tokens", async () => {
        await insertSession({
            id: "session-1",
            token: currentToken,
            updatedAt: new Date(Date.now() - millisecondsPerSecond),
            userAgent: "Chrome",
            userId
        });

        await insertSession({
            id: "session-2",
            token: "token-lost",
            userAgent: "Safari",
            userId
        });

        await insertSession({
            id: "session-3",
            token: "token-stranger",
            userId: otherUserId
        });

        const app = await buildApp();
        const response = await app.request("/api/sessions");
        const rawList = (await response.json()) as Array<Record<string, unknown>>;
        const listed = parseSessionList(rawList);

        expect(response.status).toBe(okStatus);
        expect(rawList.some((entry) => Object.hasOwn(entry, "token"))).toBe(false);
        expect(listed.map((entry) => entry.id)).toEqual(["session-2", "session-1"]);
        expect(listed.find((entry) => entry.id === "session-1")?.current).toBe(true);
        expect(listed.every((entry) => entry.id !== "session-3")).toBe(true);
    });
});

describe("single session revocation", () => {
    it("revokes a session but keeps the current one signed in", async () => {
        await insertSession({ id: "session-1", token: currentToken, userId });

        await insertSession({ id: "session-2", token: "token-lost", userId });

        const app = await buildApp();
        const deleteResponse = await app.request("/api/sessions/session-2", { method: "DELETE" });

        expect(deleteResponse.status).toBe(noContentStatus);

        const listed = await listSessions(app);

        expect(listed.map((entry) => entry.id)).toEqual(["session-1"]);
        expect(listed[0]?.current).toBe(true);
    });

    it("returns 404 when the session belongs to another user", async () => {
        await insertSession({ id: "session-1", token: currentToken, userId });

        await insertSession({
            id: "session-9",
            token: "token-stranger",
            userId: otherUserId
        });

        const strangerApp = await buildApp(otherUserId);
        const deleteResponse = await strangerApp.request("/api/sessions/session-9", { method: "DELETE" });

        expect(deleteResponse.status).toBe(notFoundStatus);

        const listed = await listSessions(await buildApp());

        expect(listed.map((entry) => entry.id)).toEqual(["session-1"]);
    });

    it("rejects revocation when the sign-in is stale", async () => {
        await insertSession({ id: "session-1", token: currentToken, userId });

        await insertSession({ id: "session-2", token: "token-lost", userId });

        const staleApp = await buildApp(
            userId,
            new Date(Date.now() - staleSigninMinutes * secondsPerMinute * millisecondsPerSecond)
        );

        const deleteResponse = await staleApp.request("/api/sessions/session-2", { method: "DELETE" });

        expect(deleteResponse.status).toBe(forbiddenStatus);
        expect(await deleteResponse.json()).toMatchObject({
            error: {
                code: "session.reauthenticate"
            }
        });

        const listed = await listSessions(await buildApp());

        expect(listed).toHaveLength(sessionsInStaleWindow);
    });
});

describe("bulk session revocation", () => {
    it("revokes all sessions except the current one across devices", async () => {
        await insertSession({ id: "session-1", token: currentToken, userId });

        await insertSession({ id: "session-2", token: "token-lost-phone", userId });

        await insertSession({ id: "session-3", token: "token-lost-tablet", userId });

        await insertSession({
            id: "session-4",
            token: "token-stranger",
            userId: otherUserId
        });

        const app = await buildApp();
        const deleteResponse = await app.request("/api/sessions/others", { method: "DELETE" });

        expect(deleteResponse.status).toBe(noContentStatus);

        const listed = await listSessions(app);

        expect(listed.map((entry) => entry.id)).toEqual(["session-1"]);

        const strangerList = await listSessions(await buildApp(otherUserId));

        expect(strangerList.map((entry) => entry.id)).toEqual(["session-4"]);
    });
});

describe("session route authentication", () => {
    it("rejects an unauthenticated session request through the composed server", async () => {
        const response = await requestServer("/api/sessions", { method: "GET" });

        expect(response.status).toBe(unauthorizedStatus);
    });
});
