import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { embeddingDimensions } from "../db/schema";

const maxEmbeddingInputLength = 8000;
const oversizedInputLength = 9000;
const zeroValue = 0;
const zeroVector = Array.from({ length: embeddingDimensions }, () => zeroValue);
const providerResponse = (): Response =>
    Response.json({ data: Array.from({ length: 1 }, () => ({ embedding: zeroVector })) });

const sentEmbeddingInput = (fetchMock: ReturnType<typeof vi.fn>): string => {
    const [, init] = fetchMock.mock.calls[0] as [unknown, { body: string }];
    const { input } = JSON.parse(init.body) as { input: string };

    return input;
};

beforeAll(() => {
    process.env.BETTER_AUTH_SECRET = "test-secret-at-least-thirty-two-characters";
    process.env.BETTER_AUTH_URL = "http://localhost:3300";
    process.env.DATABASE_URL = "postgresql://user:password@127.0.0.1:5432/test";
    process.env.EMBEDDING_API_KEY = "test-embedding-key";
    vi.resetModules();
});

afterAll(() => {
    vi.unstubAllGlobals();
});

it.each([
    [
        "embed sends at most 8000 characters of the input to the provider",
        "a".repeat(oversizedInputLength),
        "a".repeat(maxEmbeddingInputLength)
    ],
    ["embed sends short input unchanged", "cat", "cat"]
])("%s", async (description, input, expected) => {
    const { embed } = await import("./embedding");
    const fetchMock = vi.fn(providerResponse);

    vi.stubGlobal("fetch", fetchMock);

    const vector = await embed(input, "embedding-cap-user");

    expect(vector).toEqual(zeroVector);
    expect(sentEmbeddingInput(fetchMock)).toBe(expected);
});
