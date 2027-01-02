import { beforeAll, expect, it } from "vitest";
import type { AuthEnv } from "./authApi";
import { Hono } from "hono";
import { httpStatus } from "./lib/http";
import { setupTestDatabase } from "./db/testDatabase";

const userId = "settings-user";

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

const patch = async (body: object): Promise<Response> =>
    app.request("/api/me", {
        body: JSON.stringify(body),
        headers: [["content-type", "application/json"]],
        method: "PATCH"
    });

const me = async (): Promise<unknown> => (await app.request("/api/me")).json();

it("saves each scope's sort option and returns them from GET /api/me", async () => {
    const saved = await patch({ sortByActive: "readingTimeShortest", sortByArchived: "titleAsc" });

    expect(saved.status).toBe(httpStatus.noContent);
    expect(await me()).toMatchObject({ sortByActive: "readingTimeShortest", sortByArchived: "titleAsc" });
});

it("rejects an unknown sort option", async () => {
    const response = await patch({ sortByActive: "unknown" });

    expect(response.status).toBe(httpStatus.badRequest);
    expect(await response.json()).toHaveProperty("error.code", "auth.invalidSortBy");
});

it("returns the default actions for a new account", async () => {
    expect(await me()).toMatchObject({
        readerMode: true,
        swipeActionLeft: "delete",
        swipeActionReaderUp: "close",
        swipeActionRight: "archive"
    });
});

it("saves each swipe action, allowing the same one on every gesture", async () => {
    const saved = await patch({
        swipeActionLeft: "edit",
        swipeActionReaderUp: "delete",
        swipeActionRight: "edit"
    });

    expect(saved.status).toBe(httpStatus.noContent);
    expect(await me()).toMatchObject({
        swipeActionLeft: "edit",
        swipeActionReaderUp: "delete",
        swipeActionRight: "edit"
    });
});

it("allows closing the reader with the reader pull-up action", async () => {
    const saved = await patch({ swipeActionReaderUp: "close" });

    expect(saved.status).toBe(httpStatus.noContent);
    expect(await me()).toMatchObject({ swipeActionReaderUp: "close" });
});

it("rejects an unknown swipe action", async () => {
    const response = await patch({ swipeActionLeft: "open" });

    expect(response.status).toBe(httpStatus.badRequest);
    expect(await response.json()).toHaveProperty("error.code", "auth.invalidSwipeAction");
});

it("rejects the reader close action for list swipes", async () => {
    const response = await patch({ swipeActionLeft: "close" });

    expect(response.status).toBe(httpStatus.badRequest);
    expect(await response.json()).toHaveProperty("error.code", "auth.invalidSwipeAction");
});
