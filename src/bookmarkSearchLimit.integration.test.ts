import { beforeAll, describe, expect, it } from "vitest";
import { Hono } from "hono";
import { saveTestBookmark } from "./db/bookmarkFixture";
import { setupTestDatabase } from "./db/testDatabase";

const userId = "search-limit-user";
const queryAtTheLimit = 512;
const overlongQueryLength = 513;
const ok = 200;
const badRequest = 400;

setupTestDatabase([userId]);

const app = new Hono<{ Variables: { userId: string } }>();

app.use("*", async (context, next) => {
    context.set("userId", userId);
    await next();
});

const list = async (query: string): Promise<Response> =>
    app.request(`/api/bookmarks?scope=active&q=${encodeURIComponent(query)}`);

beforeAll(async () => {
    const { bookmarkApi } = await import("./bookmarkApi");
    app.route("/", bookmarkApi);

    await saveTestBookmark(userId, "search-limit-cat");
});

describe("bookmark search input limit", () => {
    it("refuses a query longer than 512 characters", async () => {
        const response = await list("a".repeat(overlongQueryLength));

        expect(response.status).toBe(badRequest);

        const body = (await response.json()) as { error: { code: string } };

        expect(body.error.code).toBe("bookmark.tooLong");
    });

    it("accepts a query of 512 characters", async () => {
        expect((await list("a".repeat(queryAtTheLimit))).status).toBe(ok);
    });

    it("finds bookmarks by keyword", async () => {
        const response = await list("search-limit-cat");

        expect(response.status).toBe(ok);

        const page = (await response.json()) as { bookmarks: Array<{ url: string }> };

        expect(page.bookmarks.some((bookmark) => bookmark.url.includes("search-limit-cat"))).toBe(true);
    });
});
