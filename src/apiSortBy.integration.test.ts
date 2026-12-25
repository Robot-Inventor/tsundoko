import { beforeAll, describe, expect, it } from "vitest";
import { Hono } from "hono";
import { bookmarks } from "./db/schema";
import { setupTestDatabase } from "./db/testDatabase";
import { type } from "arktype";

const userId = "sort-settings-user";
const badRequest = 400;
const ok = 200;

const listedBookmarks = type({
    bookmarks: type({ title: "string" }).array(),
    nextCursor: "string | null"
});

const getDatabase = setupTestDatabase([userId]);

const app = new Hono<{ Variables: { userId: string } }>();

app.use("*", async (context, next) => {
    context.set("userId", userId);
    await next();
});

const list = async (query: string): Promise<typeof listedBookmarks.infer> => {
    const response = await app.request(`/api/bookmarks?scope=active&${query}`);

    expect(response.status).toBe(ok);

    return listedBookmarks.assert(await response.json());
};

const bookmark = (
    title: string,
    addedAt: string,
    extra: Partial<typeof bookmarks.$inferInsert> = {}
): typeof bookmarks.$inferInsert => ({
    addedAt: new Date(addedAt),
    siteName: "example.com",
    title,
    url: `https://example.com/${title}`,
    userId,
    ...extra
});

beforeAll(async () => {
    const { bookmarkApi } = await import("./bookmarkApi");
    app.route("/", bookmarkApi);

    await getDatabase()
        .insert(bookmarks)
        .values([
            bookmark("zebra", "2024-01-01", { publishedAt: new Date("2024-03-01") }),
            bookmark("alpha", "2024-02-01", { publishedAt: new Date("2024-02-01") }),
            bookmark("middle", "2024-03-01", { publishedAt: new Date("2024-01-01") })
        ]);
});

describe("bookmark list sort API", () => {
    it.each([
        ["titleAsc", ["alpha", "middle", "zebra"]],
        ["publishedNewest", ["zebra", "alpha", "middle"]],
        ["unknown", ["middle", "alpha", "zebra"]]
    ] as const)("orders by %s, falling back to newest for unknown options", async (sortBy, expected) => {
        const page = await list(`sortBy=${sortBy}`);

        expect(page.bookmarks.map((item) => item.title)).toEqual(expected);
    });

    it("rejects a damaged cursor", async () => {
        const response = await app.request("/api/bookmarks?scope=active&cursor=not-a-cursor");

        expect(response.status).toBe(badRequest);
    });
});

describe("bookmark list reading time API", () => {
    beforeAll(async () => {
        await getDatabase()
            .insert(bookmarks)
            .values([
                bookmark("long", "2024-04-01", { readingTime: 20 }),
                bookmark("short", "2024-05-01", { readingTime: 2 }),
                bookmark("medium", "2024-06-01", { readingTime: 8 })
            ]);
    });

    it.each([
        ["sortBy=readingTimeShortest", ["short", "medium", "long", "middle", "alpha", "zebra"]],
        ["sortBy=readingTimeLongest", ["long", "medium", "short", "middle", "alpha", "zebra"]],
        ["readingTime=short", ["short", "middle", "alpha", "zebra"]],
        ["readingTime=medium", ["medium"]],
        ["readingTime=long", ["long"]]
    ] as const)("lists titles for %s", async (query, expected) => {
        const page = await list(query);

        expect(page.bookmarks.map((item) => item.title)).toEqual(expected);
    });

    it("pages through reading-time sorted results with a cursor", async () => {
        const query = "sortBy=readingTimeShortest&limit=3";
        const first = await list(query);

        expect(first.bookmarks.map((item) => item.title)).toEqual(["short", "medium", "long"]);
        expect(first.nextCursor).not.toBeNull();

        const next = await list(`${query}&cursor=${String(first.nextCursor)}`);

        expect(next.bookmarks.map((item) => item.title)).toEqual(["middle", "alpha", "zebra"]);
    });
});
