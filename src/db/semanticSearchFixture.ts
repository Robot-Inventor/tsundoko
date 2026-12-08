import { type TestDatabase, containerTimeoutMs, startTestDatabase } from "./testDatabase";
import { afterAll, beforeAll, vi } from "vitest";
import { bookmarks, embeddingDimensions } from "./schema";
import type { SavedBookmark } from "../lib/bookmark";
import { createServer } from "node:http";
import { eq } from "drizzle-orm";
import { httpStatus } from "../lib/httpStatus";
import { user } from "./auth-schema";

const ephemeralPort = 0;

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

const fakeEmbedding = (text: string, dimensions = embeddingDimensions): number[] => {
    const vector = Array.from({ length: dimensions }, () => unsetValue);

    if (/cat|feline/iu.test(text)) {
        vector[catDimension] = selectedValue;
    } else if (/dog|canine/iu.test(text)) {
        vector[dogDimension] = selectedValue;
    } else {
        vector[otherDimension] = selectedValue;
    }

    return vector;
};

const embeddingServer = createServer((request, response) => {
    embeddingState.requests += 1;

    if (embeddingState.fail) {
        response.writeHead(httpStatus.internalServerError).end();

        return;
    }

    const body: string[] = [];

    request.setEncoding("utf8");
    request.on("data", (chunk: string) => body.push(chunk));
    request.on("end", () => {
        let input = "";

        try {
            const parsed: unknown = JSON.parse(body.join(""));

            const hasInput = typeof parsed === "object" && parsed !== null && "input" in parsed;

            if (hasInput) {
                const { input: value } = parsed;

                if (typeof value === "string") {
                    input = value;
                }
            }
        } catch {
            response.writeHead(httpStatus.badRequest).end();

            return;
        }

        response.writeHead(httpStatus.ok, {
            "content-type": "application/json"
        });

        response.end(
            JSON.stringify({
                data: [
                    {
                        embedding: fakeEmbedding(input, embeddingState.dimensions)
                    }
                ]
            })
        );
    });
});

const state: { current?: TestDatabase } = {};

const getSetup = (): TestDatabase => {
    if (!state.current) {
        throw new Error("テスト用データベースが起動していません。");
    }

    return state.current;
};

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

    if (!saved) {
        throw new Error("テスト用ブックマークを保存できませんでした。");
    }

    const embedding = await embed(
        embeddingInput({ content, description: saved.description, tags, title: saved.title }),
        owner
    );

    if (embedding) {
        await updateBookmarkEmbedding(saved.id, embedding, owner);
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
    const [row] = await getSetup()
        .database.select({ embedding: bookmarks.embedding })
        .from(bookmarks)
        .where(eq(bookmarks.id, id));

    return row?.embedding ?? null;
};

beforeAll(async () => {
    const setup = await startTestDatabase();
    state.current = setup;
    const { database } = setup;

    await new Promise<void>((resolve) => {
        embeddingServer.listen(ephemeralPort, "127.0.0.1", resolve);
    });

    const address = embeddingServer.address();

    if (!address || typeof address === "string") {
        throw new Error("テスト用埋め込みサーバーが起動していません。");
    }

    await database.insert(user).values([
        {
            createdAt: new Date(),
            email: "semantic@example.com",
            id: semanticUserId,
            name: "Semantic",
            updatedAt: new Date()
        },
        {
            createdAt: new Date(),
            email: "other-semantic@example.com",
            id: otherSemanticUserId,
            name: "Other semantic",
            updatedAt: new Date()
        }
    ]);

    process.env["BETTER_AUTH_SECRET"] = "test-secret-at-least-thirty-two-characters";
    process.env["BETTER_AUTH_URL"] = "http://localhost:3300";
    process.env["DATABASE_URL"] = setup.connectionUri;
    process.env["EMBEDDING_API_KEY"] = "test-key";
    process.env["EMBEDDING_BASE_URL"] = `http://127.0.0.1:${String(address.port)}`;
    process.env["EMBEDDING_MODEL"] = "test-model";
    process.env["ENABLE_SIGNUP"] = "false";

    vi.resetModules();
}, containerTimeoutMs);

afterAll(async () => {
    embeddingServer.closeAllConnections();

    await new Promise<void>((resolve) => {
        embeddingServer.close(() => {
            resolve();
        });
    });

    await state.current?.client.end();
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
