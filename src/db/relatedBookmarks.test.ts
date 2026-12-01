import { type TestDatabase, containerTimeoutMs, startTestDatabase } from "./testDatabase";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { bookmarks, embeddingDimensions } from "./schema";
import { eq } from "drizzle-orm";
import { user } from "./auth-schema";

const relatedUserId = "related-user";
const otherRelatedUserId = "other-related-user";

const catDimension = 0;
const dogDimension = 1;
const selectedValue = 1;
const unsetValue = 0;
const similarBookmarkCount = 6;
const expectedRelatedCount = 5;

// One-hot vectors stand in for a real model: rows sharing a direction are close in cosine
// distance, rows on other dimensions are far apart.
const oneHotVector = (dimension: number): number[] => {
    const vector = Array.from({ length: embeddingDimensions }, () => unsetValue);

    vector[dimension] = selectedValue;

    return vector;
};

const catVector = oneHotVector(catDimension);
const dogVector = oneHotVector(dogDimension);

const state: { current?: TestDatabase } = {};

const getSetup = (): TestDatabase => {
    if (!state.current) {
        throw new Error("テスト用データベースが起動していません。");
    }

    return state.current;
};

// The save flow has its own tests; inserting rows directly keeps the fixture on the embedding
// column, which is all the related query reads. Scenarios edit the archived flag or owner row
// afterwards.
const insertVectorBookmark = async (path: string, title: string, embedding: number[] | null): Promise<string> => {
    const id = crypto.randomUUID();

    await getSetup()
        .database.insert(bookmarks)
        .values({
            addedAt: new Date(),
            archivedAt: null,
            embedding,
            id,
            siteName: "example.com",
            title,
            url: `https://example.com/${path}`,
            userId: relatedUserId
        });

    return id;
};

const relatedTitles = async (id: string, userId = relatedUserId): Promise<string[]> => {
    const { getRelatedBookmarks } = await import("./bookmarkRelated");

    return ((await getRelatedBookmarks(id, userId)) ?? []).map((bookmark) => bookmark.title);
};

beforeAll(async () => {
    const setup = await startTestDatabase();
    const { database } = setup;

    await database.insert(user).values([
        {
            createdAt: new Date(),
            email: "related@example.com",
            id: relatedUserId,
            name: "Related",
            updatedAt: new Date()
        },
        {
            createdAt: new Date(),
            email: "other-related@example.com",
            id: otherRelatedUserId,
            name: "Other related",
            updatedAt: new Date()
        }
    ]);

    process.env.BETTER_AUTH_SECRET = "test-secret-at-least-thirty-two-characters";
    process.env.BETTER_AUTH_URL = "http://localhost:3300";
    process.env.DATABASE_URL = setup.connectionUri;
    process.env.ENABLE_SIGNUP = "false";

    state.current = setup;

    vi.resetModules();
}, containerTimeoutMs);

afterAll(async () => {
    await getSetup().client.end();
});

describe("related bookmarks", () => {
    it("orders matches by embedding similarity and excludes the current bookmark", async () => {
        const currentId = await insertVectorBookmark("current", "Current article", catVector);

        await insertVectorBookmark("close", "Close article", catVector);
        await insertVectorBookmark("far", "Far article", dogVector);

        expect(await relatedTitles(currentId)).toEqual(["Close article", "Far article"]);
    });

    it("skips archived bookmarks and bookmarks without an embedding", async () => {
        const currentId = await insertVectorBookmark("current-filtered", "Current article", catVector);
        const archivedId = await insertVectorBookmark("archived", "Archived article", catVector);

        await getSetup().database.update(bookmarks).set({ archivedAt: new Date() }).where(eq(bookmarks.id, archivedId));

        await insertVectorBookmark("vector-less", "Vector-less article", null);
        await insertVectorBookmark("kept", "Kept article", dogVector);

        expect(await relatedTitles(currentId)).toEqual(["Kept article"]);
    });

    it("never returns another user's bookmarks", async () => {
        const currentId = await insertVectorBookmark("current-scoped", "Current article", catVector);
        const foreignId = await insertVectorBookmark("foreign", "Foreign article", catVector);

        await getSetup()
            .database.update(bookmarks)
            .set({ userId: otherRelatedUserId })
            .where(eq(bookmarks.id, foreignId));

        await insertVectorBookmark("own", "Own article", dogVector);

        expect(await relatedTitles(currentId)).toEqual(["Own article"]);
    });

    it("caps the list at five articles", async () => {
        const currentId = await insertVectorBookmark("current-capped", "Current article", catVector);

        await Promise.all(
            Array.from({ length: similarBookmarkCount }, (_unused, offset) =>
                insertVectorBookmark(`similar-${String(offset)}`, `Similar article ${String(offset)}`, catVector)
            )
        );

        const titles = await relatedTitles(currentId);

        expect(titles).toHaveLength(expectedRelatedCount);
        expect(titles).not.toContain("Current article");
    });

    it("returns an empty list for a bookmark without a vector and null for a missing bookmark", async () => {
        const vectorlessId = await insertVectorBookmark("vectorless-current", "Vector-less current", null);

        expect(await relatedTitles(vectorlessId)).toEqual([]);

        const { getRelatedBookmarks } = await import("./bookmarkRelated");

        expect(await getRelatedBookmarks(crypto.randomUUID(), relatedUserId)).toBeNull();
    });
});
