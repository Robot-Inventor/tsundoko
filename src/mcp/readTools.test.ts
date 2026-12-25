import { expect, it, vi } from "vitest";
import { type } from "arktype";

const queryAtTheLimit = 512;
const overlongQueryLength = 513;

process.env.BETTER_AUTH_SECRET = "test-secret-at-least-thirty-two-characters";
process.env.BETTER_AUTH_URL = "http://localhost:3300";
process.env.DATABASE_URL = "postgresql://user:password@127.0.0.1:5432/test";

vi.resetModules();

const { searchInput } = await import("./readTools");

it.each([
    ["rejects a query longer than 512 characters", "a".repeat(overlongQueryLength), true],
    ["accepts a query of 512 characters", "a".repeat(queryAtTheLimit), false]
] as const)("%s", (_description, query, invalid) => {
    expect(searchInput({ query }) instanceof type.errors).toBe(invalid);
});
