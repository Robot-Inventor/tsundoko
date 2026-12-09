import { type TestDatabase, containerTimeoutMs, startTestDatabase } from "./db/testDatabase";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AuthEnv } from "./authMiddleware";
import { Hono } from "hono";
import { user } from "./db/auth-schema";

const userId = "swipe-settings-user";
const noContent = 204;
const badRequest = 400;

const state: { current?: TestDatabase } = {};

const getSetup = (): TestDatabase => {
    if (!state.current) {
        throw new Error("テスト用データベースが起動していません。");
    }

    return state.current;
};

const accountApp = async (): Promise<Hono<AuthEnv>> => {
    const { accountApi } = await import("./accountApi");
    const app = new Hono<AuthEnv>();

    app.use("*", async (context, next) => {
        context.set("sessionStartedAt", new Date());
        context.set("userId", userId);
        await next();
    });

    app.route("/", accountApi);

    return app;
};

const jsonPatch = (body: object): RequestInit => ({
    body: JSON.stringify(body),
    headers: {
        "content-type": "application/json"
    },
    method: "PATCH"
});

beforeAll(async () => {
    const setup = await startTestDatabase();

    await setup.database.insert(user).values({
        createdAt: new Date(),
        email: "swipe@example.com",
        id: userId,
        name: "Swipe",
        updatedAt: new Date()
    });

    process.env.BETTER_AUTH_SECRET = "test-secret-at-least-thirty-two-characters";
    process.env.BETTER_AUTH_URL = "http://localhost:3300";
    process.env.DATABASE_URL = setup.connectionUri;
    delete process.env.EMBEDDING_API_KEY;

    state.current = setup;

    vi.resetModules();
}, containerTimeoutMs);

afterAll(async () => {
    await getSetup().client.end();
});

describe("account swipe action settings API", () => {
    it("returns the default actions for a new account", async () => {
        const app = await accountApp();
        const response = await app.request("/api/me");

        expect(await response.json()).toMatchObject({
            swipeActionLeft: "delete",
            swipeActionRight: "archive"
        });
    });

    it("saves each side's action, allowing the same one on both sides", async () => {
        const app = await accountApp();
        const saved = await app.request("/api/me", jsonPatch({ swipeActionLeft: "edit", swipeActionRight: "edit" }));

        expect(saved.status).toBe(noContent);

        const response = await app.request("/api/me");

        expect(await response.json()).toMatchObject({
            swipeActionLeft: "edit",
            swipeActionRight: "edit"
        });
    });

    it("rejects an unknown swipe action", async () => {
        const app = await accountApp();
        const response = await app.request("/api/me", jsonPatch({ swipeActionLeft: "open" }));

        expect(response.status).toBe(badRequest);
        expect(await response.json()).toMatchObject({
            error: {
                code: "auth.invalidSwipeAction"
            }
        });
    });
});
