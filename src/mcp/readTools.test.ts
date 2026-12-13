import { beforeAll, describe, expect, it, vi } from "vitest";
import { type } from "arktype";

const queryAtTheLimit = 512;
const overlongQueryLength = 513;

beforeAll(() => {
    process.env.BETTER_AUTH_SECRET = "test-secret-at-least-thirty-two-characters";
    process.env.BETTER_AUTH_URL = "http://localhost:3300";
    process.env.DATABASE_URL = "postgresql://user:password@127.0.0.1:5432/test";

    vi.resetModules();
});

describe("search tool input", () => {
    it("rejects a query longer than 512 characters", async () => {
        const { searchInput } = await import("./readTools");

        expect(searchInput({ query: "a".repeat(overlongQueryLength) }) instanceof type.errors).toBe(true);
    });

    it("accepts a query of 512 characters", async () => {
        const { searchInput } = await import("./readTools");

        expect(searchInput({ query: "a".repeat(queryAtTheLimit) }) instanceof type.errors).toBe(false);
    });
});
