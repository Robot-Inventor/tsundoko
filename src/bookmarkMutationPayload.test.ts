import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const bookmarkId = "0194f1c4-0000-7000-8000-000000000000";
const overlongTitleLength = 513;
const badRequest = 400;

beforeAll(() => {
    process.env.BETTER_AUTH_SECRET = "test-secret-at-least-thirty-two-characters";
    process.env.BETTER_AUTH_URL = "http://localhost:3300";
    process.env.DATABASE_URL = "postgresql://user:password@127.0.0.1:5432/test";

    vi.resetModules();
});

afterAll(() => {
    vi.unstubAllGlobals();
});

describe("bookmark edit payload", () => {
    it("rejects a title longer than 512 characters", async () => {
        const { bookmarkMutationApi } = await import("./bookmarkMutationApi");

        const response = await bookmarkMutationApi.request(`/api/bookmarks/${bookmarkId}`, {
            body: JSON.stringify({ tags: [], title: "a".repeat(overlongTitleLength) }),
            headers: {
                "content-type": "application/json"
            },
            method: "PUT"
        });

        expect(response.status).toBe(badRequest);

        const body = (await response.json()) as { error: { code: string } };

        expect(body.error.code).toBe("bookmark.invalidTitle");
    });
});
