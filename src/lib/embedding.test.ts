import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { embeddingDimensions } from "../db/schema";

const apiKey = "test-embedding-key";
const maxEmbeddingInputLength = 8000;
const oversizedInputLength = 9000;
const firstCall = 0;
const unsetValue = 0;
const zeroVector = Array.from({ length: embeddingDimensions }, () => unsetValue);

const providerResponse = (): Response =>
    Response.json({
        data: [
            {
                embedding: zeroVector
            }
        ]
    });

const sentEmbeddingInput = (fetchMock: ReturnType<typeof vi.fn>, call: number): string => {
    const [, init] = fetchMock.mock.calls[call] as [unknown, { body: string }];
    const { input } = JSON.parse(init.body) as { input: string };

    return input;
};

beforeAll(() => {
    process.env.BETTER_AUTH_SECRET = "test-secret-at-least-thirty-two-characters";
    process.env.BETTER_AUTH_URL = "http://localhost:3300";
    process.env.DATABASE_URL = "postgresql://user:password@127.0.0.1:5432/test";
    process.env.EMBEDDING_API_KEY = apiKey;

    vi.resetModules();
});

afterAll(() => {
    vi.unstubAllGlobals();
});

describe("embed", () => {
    it("sends at most 8000 characters of the input to the provider", async () => {
        const { embed } = await import("./embedding");
        const fetchMock = vi.fn(providerResponse);

        vi.stubGlobal("fetch", fetchMock);

        const vector = await embed("a".repeat(oversizedInputLength), "embedding-cap-user");

        expect(vector).toEqual(zeroVector);
        expect(sentEmbeddingInput(fetchMock, firstCall)).toBe("a".repeat(maxEmbeddingInputLength));
    });

    it("sends short input unchanged", async () => {
        const { embed } = await import("./embedding");
        const fetchMock = vi.fn(providerResponse);

        vi.stubGlobal("fetch", fetchMock);

        await embed("cat", "embedding-cap-user");

        expect(sentEmbeddingInput(fetchMock, firstCall)).toBe("cat");
    });
});
