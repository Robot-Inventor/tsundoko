import { type TestDatabase, containerTimeoutMs, startTestDatabase } from "./db/testDatabase";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AuthEnv } from "./authMiddleware";
import { Hono } from "hono";
import { bookmarks } from "./db/schema";
import { type } from "arktype";
import { user } from "./db/auth-schema";

const userId = "sort-settings-user";
const noContent = 204;
const badRequest = 400;
const ok = 200;

const listedBookmarks = type({
    bookmarks: type({ title: "string" }).array(),
    nextCursor: "string | null"
});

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

const bookmarkApp = async (): Promise<Hono<{ Variables: { userId: string } }>> => {
    const { bookmarkApi } = await import("./bookmarkApi");
    const app = new Hono<{ Variables: { userId: string } }>();

    app.use("*", async (context, next) => {
        context.set("userId", userId);
        await next();
    });

    app.route("/", bookmarkApi);

    return app;
};

const jsonPatch = (body: object): RequestInit => ({
    body: JSON.stringify(body),
    headers: {
        "content-type": "application/json"
    },
    method: "PATCH"
});

const titles = async (response: Response): Promise<string[]> => {
    const parsed = listedBookmarks(await response.json());

    if (parsed instanceof type.errors) {
        throw new Error(parsed.summary);
    }

    return parsed.bookmarks.map((bookmark) => bookmark.title);
};

beforeAll(async () => {
    const setup = await startTestDatabase();

    await setup.database.insert(user).values({
        createdAt: new Date(),
        email: "sort@example.com",
        id: userId,
        name: "Sort",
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

describe("account sort settings API", () => {
    it("saves each scope's sort option and returns them from GET /api/me", async () => {
        const app = await accountApp();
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
        const app = await accountApp();
        const response = await app.request("/api/me", jsonPatch({ sortByActive: "unknown" }));

        expect(response.status).toBe(badRequest);
        expect(await response.json()).toMatchObject({
            error: {
                code: "auth.invalidSortBy"
            }
        });
    });
});

describe("bookmark list sort API", () => {
    it("orders the list by the requested sort option", async () => {
        const { database } = getSetup();

        await database.insert(bookmarks).values([
            {
                addedAt: new Date("2024-01-01T00:00:00.000Z"),
                publishedAt: new Date("2024-03-01T00:00:00.000Z"),
                siteName: "example.com",
                title: "zebra",
                url: "https://example.com/api-zebra",
                userId
            },
            {
                addedAt: new Date("2024-02-01T00:00:00.000Z"),
                publishedAt: new Date("2024-02-01T00:00:00.000Z"),
                siteName: "example.com",
                title: "alpha",
                url: "https://example.com/api-alpha",
                userId
            },
            {
                addedAt: new Date("2024-03-01T00:00:00.000Z"),
                publishedAt: new Date("2024-01-01T00:00:00.000Z"),
                siteName: "example.com",
                title: "middle",
                url: "https://example.com/api-middle",
                userId
            }
        ]);

        const app = await bookmarkApp();
        const response = await app.request("/api/bookmarks?scope=active&sortBy=titleAsc");

        expect(response.status).toBe(ok);
        expect(await titles(response)).toEqual(["alpha", "middle", "zebra"]);
    });

    it("orders the list by publication date", async () => {
        const app = await bookmarkApp();
        const response = await app.request("/api/bookmarks?scope=active&sortBy=publishedNewest");

        expect(response.status).toBe(ok);
        expect(await titles(response)).toEqual(["zebra", "alpha", "middle"]);
    });

    it("falls back to the default order for an unknown sort option", async () => {
        const app = await bookmarkApp();
        const response = await app.request("/api/bookmarks?scope=active&sortBy=unknown");

        expect(response.status).toBe(ok);
        expect(await titles(response)).toEqual(["middle", "alpha", "zebra"]);
    });

    it("rejects a damaged cursor", async () => {
        const app = await bookmarkApp();
        const response = await app.request("/api/bookmarks?scope=active&cursor=not-a-cursor");

        expect(response.status).toBe(badRequest);
    });
});

describe("bookmark list reading time API", () => {
    beforeAll(async () => {
        const { database } = getSetup();

        await database.insert(bookmarks).values([
            {
                addedAt: new Date("2024-04-01T00:00:00.000Z"),
                readingTime: 20,
                siteName: "example.com",
                title: "long",
                url: "https://example.com/reading-time-long",
                userId
            },
            {
                addedAt: new Date("2024-05-01T00:00:00.000Z"),
                readingTime: 2,
                siteName: "example.com",
                title: "short",
                url: "https://example.com/reading-time-short",
                userId
            },
            {
                addedAt: new Date("2024-06-01T00:00:00.000Z"),
                readingTime: 8,
                siteName: "example.com",
                title: "medium",
                url: "https://example.com/reading-time-medium",
                userId
            }
        ]);
    });

    it("orders the list by reading time and keeps uncalculated items last", async () => {
        const app = await bookmarkApp();

        const shortest = await app.request("/api/bookmarks?scope=active&sortBy=readingTimeShortest");

        expect(await titles(shortest)).toEqual(["short", "medium", "long", "middle", "alpha", "zebra"]);

        const longest = await app.request("/api/bookmarks?scope=active&sortBy=readingTimeLongest");

        expect(await titles(longest)).toEqual(["long", "medium", "short", "middle", "alpha", "zebra"]);
    });

    it("pages through reading-time sorted results with a cursor", async () => {
        const app = await bookmarkApp();
        const first = await app.request("/api/bookmarks?scope=active&sortBy=readingTimeShortest&limit=3");
        const parsed = listedBookmarks(await first.json());

        if (parsed instanceof type.errors) {
            throw new Error(parsed.summary);
        }

        expect(parsed.bookmarks.map((bookmark) => bookmark.title)).toEqual(["short", "medium", "long"]);

        const cursor = parsed.nextCursor;

        expect(cursor).not.toBeNull();

        const next = await app.request(
            `/api/bookmarks?scope=active&sortBy=readingTimeShortest&limit=3&cursor=${String(cursor)}`
        );

        expect(await titles(next)).toEqual(["middle", "alpha", "zebra"]);
    });

    it("filters the list by reading time range", async () => {
        const app = await bookmarkApp();

        const short = await app.request("/api/bookmarks?scope=active&readingTime=short");

        expect(await titles(short)).toEqual(["short", "middle", "alpha", "zebra"]);

        const medium = await app.request("/api/bookmarks?scope=active&readingTime=medium");

        expect(await titles(medium)).toEqual(["medium"]);

        const long = await app.request("/api/bookmarks?scope=active&readingTime=long");

        expect(await titles(long)).toEqual(["long"]);
    });
});
