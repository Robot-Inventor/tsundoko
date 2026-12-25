import { afterAll, beforeAll } from "vitest";
import { bookmarks, embeddingDimensions } from "./schema";
import type { SavedBookmark } from "../lib/bookmark";
import { eq } from "drizzle-orm";
import { httpStatus } from "../lib/http";
import { setupTestDatabase } from "./testDatabase";
import { type } from "arktype";

const semanticUserId = "semantic-user";
const otherSemanticUserId = "other-semantic-user";

const catDimension = 0;
const dogDimension = 1;
const otherDimension = 2;
const selectedValue = 1;
const unsetValue = 0;

const embeddingState = {
    dimensions: embeddingDimensions,
    fail: false,
    requests: 0
};

const embeddingRequest = type({ "input?": "string" });
const originalFetch = globalThis.fetch;

const embeddingPatterns = [/cat|feline/iu, /dog|canine/iu] as const;
const embeddingDimensionsByPattern = [catDimension, dogDimension] as const;

const fakeEmbedding = (text: string, dimensions = embeddingDimensions): number[] => {
    const vector = Array.from({ length: dimensions }, () => unsetValue);
    const patternIndex = embeddingPatterns.findIndex((pattern) => pattern.test(text));

    vector[embeddingDimensionsByPattern[patternIndex] ?? otherDimension] = selectedValue;

    return vector;
};

const embeddingFetch = async (request: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const endpoint = request instanceof Request ? request.url : request.toString();

    if (!endpoint.endsWith("/embeddings")) return originalFetch(request, init);

    embeddingState.requests += 1;

    if (embeddingState.fail) return new Response(null, { status: httpStatus.internalServerError });

    const parsed = embeddingRequest(JSON.parse(typeof init?.body === "string" ? init.body : ""));
    const input = parsed instanceof type.errors ? "" : (parsed.input ?? "");

    return Response.json({
        data: [
            {
                embedding: fakeEmbedding(input, embeddingState.dimensions)
            }
        ]
    });
};

globalThis.fetch = embeddingFetch;

const getDatabase = setupTestDatabase([semanticUserId, otherSemanticUserId]);

interface SemanticBookmark {
    content: string | null;
    owner: string;
    path: string;
    tags?: string[];
    title: string;
}

const saveSemanticBookmark = async ({ content, owner, path, tags = [], title }: SemanticBookmark): Promise<string> => {
    const [{ saveBookmark, updateBookmarkEmbedding }, { embed, embeddingInput }] = await Promise.all([
        import("./bookmarks"),
        import("../lib/embedding")
    ]);

    const saved = await saveBookmark({
        preview: {
            content,
            description: null,
            faviconUrl: null,
            siteName: "example.com",
            thumbnailUrl: null,
            title
        },
        tagNames: tags,
        url: new URL(`https://example.com/${path}`),
        userId: owner,
        xPost: null
    });

    if (!saved) throw new Error("テスト用ブックマークを保存できませんでした。");

    const vector = await embed(embeddingInput({ content, description: saved.description, tags, title }), owner);

    if (vector) {
        await updateBookmarkEmbedding(saved.id, vector, owner);
    }

    return saved.id;
};

const searchBookmarks = async (query: string): Promise<SavedBookmark[]> => {
    const { listBookmarks } = await import("./bookmarks");
    const page = await listBookmarks({ query, scope: "active" }, semanticUserId);

    return [...page.bookmarks, ...page.related];
};

const bookmarkIds = async (query: string): Promise<string[]> =>
    (await searchBookmarks(query)).map((bookmark) => bookmark.id);

const bookmarkTitles = async (query: string): Promise<string[]> =>
    (await searchBookmarks(query)).map((bookmark) => bookmark.title);

const embeddingOf = async (id: string): Promise<number[] | null> => {
    const [row] = await getDatabase().select().from(bookmarks).where(eq(bookmarks.id, id));

    return row?.embedding ?? null;
};

beforeAll((): void => {
    process.env["EMBEDDING_API_KEY"] = "test-key";
    process.env["EMBEDDING_BASE_URL"] = "http://embedding.test";
    process.env["EMBEDDING_MODEL"] = "test-model";
});

afterAll((): void => {
    globalThis.fetch = originalFetch;
});

export {
    catDimension,
    dogDimension,
    selectedValue,
    unsetValue,
    bookmarkIds,
    bookmarkTitles,
    embeddingOf,
    embeddingState,
    otherSemanticUserId,
    saveSemanticBookmark,
    semanticUserId
};
