import { beforeAll, describe, expect, it } from "vitest";
import type { AuthEnv } from "./authMiddleware";
import { Hono } from "hono";
import { setupTestDatabase } from "./db/testDatabase";

const userId = "settings-user";
const noContent = 204;
const badRequest = 400;

setupTestDatabase([userId]);

const app = new Hono<AuthEnv>();

app.use("*", async (context, next) => {
    context.set("sessionStartedAt", new Date());
    context.set("userId", userId);
    await next();
});

beforeAll(async () => {
    const { accountApi } = await import("./accountApi");
    app.route("/", accountApi);
});

const jsonPatch = (body: object): RequestInit => ({
    body: JSON.stringify(body),
    headers: {
        "content-type": "application/json"
    },
    method: "PATCH"
});

describe("account sort settings API", () => {
    it("saves each scope's sort option and returns them from GET /api/me", async () => {
        const saved = await app.request(
            "/api/me",
            jsonPatch({ sortByActive: "readingTimeShortest", sortByArchived: "titleAsc" })
        );

        expect(saved.status).toBe(noContent);

        const response = await app.request("/api/me");

        expect(await response.json()).toMatchObject({
            sortByActive: "readingTimeShortest",
            sortByArchived: "titleAsc"
        });
    });

    it("rejects an unknown sort option", async () => {
        const response = await app.request("/api/me", jsonPatch({ sortByActive: "unknown" }));

        expect(response.status).toBe(badRequest);
        expect(await response.json()).toMatchObject({
            error: {
                code: "auth.invalidSortBy"
            }
        });
    });
});

describe("account swipe action settings API", () => {
    it("returns the default actions for a new account", async () => {
        const response = await app.request("/api/me");

        expect(await response.json()).toMatchObject({
            swipeActionLeft: "delete",
            swipeActionRight: "archive"
        });
    });

    it("saves each side's action, allowing the same one on both sides", async () => {
        const saved = await app.request("/api/me", jsonPatch({ swipeActionLeft: "edit", swipeActionRight: "edit" }));

        expect(saved.status).toBe(noContent);

        const response = await app.request("/api/me");

        expect(await response.json()).toMatchObject({
            swipeActionLeft: "edit",
            swipeActionRight: "edit"
        });
    });

    it("rejects an unknown swipe action", async () => {
        const response = await app.request("/api/me", jsonPatch({ swipeActionLeft: "open" }));

        expect(response.status).toBe(badRequest);
        expect(await response.json()).toMatchObject({
            error: {
                code: "auth.invalidSwipeAction"
            }
        });
    });
});
