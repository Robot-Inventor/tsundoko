import { afterAll, expect, it, vi } from "vitest";

const bookmarkId = "0194f1c4-0000-7000-8000-000000000000";
const badRequest = 400;
const overlongTitleLength = 513;

process.env.BETTER_AUTH_SECRET = "test-secret-at-least-thirty-two-characters";
process.env.BETTER_AUTH_URL = "http://localhost:3300";
process.env.DATABASE_URL = "postgresql://user:password@127.0.0.1:5432/test";

vi.resetModules();
const { bookmarkMutationApi } = await import("./bookmarkWriteApi");

afterAll(() => {
    vi.unstubAllGlobals();
});

it("rejects a title longer than 512 characters", async () => {
    const response = await bookmarkMutationApi.request(`/api/bookmarks/${bookmarkId}`, {
        body: JSON.stringify({ tags: [], title: "a".repeat(overlongTitleLength) }),
        headers: [["content-type", "application/json"]],
        method: "PUT"
    });

    expect(response.status).toBe(badRequest);
    expect(await response.json()).toHaveProperty("error.code", "bookmark.invalidTitle");
});
