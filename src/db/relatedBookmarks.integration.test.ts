import { beforeEach, describe, expect, it } from "vitest";
import { bookmarks, embeddingDimensions } from "./schema";
import { eq } from "drizzle-orm";
import { setupTestDatabase } from "./testDatabase";
import { user } from "./auth-schema";

const otherUserId = "other-related-user";

const catDimension = 0;
const dogDimension = 1;
const selectedValue = 1;
const unsetValue = 0;
const similarBookmarkCount = 6;
const expectedRelatedCount = 5;

const oneHotVector = (dimension: number): number[] => {
    const vector = Array.from({ length: embeddingDimensions }, () => unsetValue);

    vector[dimension] = selectedValue;

    return vector;
};

const catVector = oneHotVector(catDimension);
const dogVector = oneHotVector(dogDimension);

const getDatabase = setupTestDatabase([otherUserId]);

let ownerId = "";

const insertVectorBookmark = async (path: string, title: string, embedding: number[] | null): Promise<string> => {
    const id = crypto.randomUUID();

    await getDatabase()
        .insert(bookmarks)
        .values({
            addedAt: new Date(),
            archivedAt: null,
            embedding,
            id,
            siteName: "example.com",
            title,
            url: `https://example.com/${path}`,
            userId: ownerId
        });

    return id;
};

const relatedTitles = async (id: string): Promise<string[]> => {
    const { getRelatedBookmarks } = await import("./bookmarkRelated");

    return ((await getRelatedBookmarks(id, ownerId)) ?? []).map((bookmark) => bookmark.title);
};

beforeEach(async () => {
    ownerId = crypto.randomUUID();

    await getDatabase()
        .insert(user)
        .values({
            createdAt: new Date(),
            email: `${ownerId}@example.com`,
            id: ownerId,
            name: "Owner",
            updatedAt: new Date()
        });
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

        await getDatabase().update(bookmarks).set({ archivedAt: new Date() }).where(eq(bookmarks.id, archivedId));

        await insertVectorBookmark("vector-less", "Vector-less article", null);
        await insertVectorBookmark("kept", "Kept article", dogVector);

        expect(await relatedTitles(currentId)).toEqual(["Kept article"]);
    });

    it("never returns another user's bookmarks", async () => {
        const currentId = await insertVectorBookmark("current-scoped", "Current article", catVector);
        const foreignId = await insertVectorBookmark("foreign", "Foreign article", catVector);

        await getDatabase().update(bookmarks).set({ userId: otherUserId }).where(eq(bookmarks.id, foreignId));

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

        expect(await getRelatedBookmarks(crypto.randomUUID(), ownerId)).toBeNull();
    });
});
