import {
    bookmarkIds,
    bookmarkTitles,
    embeddingState,
    otherSemanticUserId,
    saveSemanticBookmark,
    semanticUserId
} from "./semanticSearchFixture";
import {
    clearsStaleEmbeddings,
    keepsEditedEmbeddingOnProviderFailure,
    skipsEmbeddingOnEquivalentTags,
    skipsEmbeddingOnUnchangedEdit
} from "./semanticEmbeddingCases";
import { describe, expect, it } from "vitest";
import { decodeBookmarkCursor } from "../lib/bookmarkCursor";
import { defaultSortBy } from "../lib/bookmarkSort";
import { embeddingDimensions } from "./schema";

describe("semantic search", () => {
    it("appends matches from the embedding space after keyword matches", async () => {
        const { setBookmarkArchived } = await import("./bookmarks");

        await saveSemanticBookmark({
            content: null,
            owner: semanticUserId,
            path: "cats",
            title: "Cats"
        });

        await saveSemanticBookmark({
            content: "feline",
            owner: semanticUserId,
            path: "feline",
            title: "Animals"
        });

        await saveSemanticBookmark({
            content: null,
            owner: otherSemanticUserId,
            path: "other-cats",
            title: "Cats"
        });

        const archivedId = await saveSemanticBookmark({
            content: null,
            owner: semanticUserId,
            path: "archived-cats",
            title: "Cats history"
        });

        await setBookmarkArchived(archivedId, new Date(), semanticUserId);

        expect(await bookmarkTitles("cat")).toEqual(["Cats", "Animals"]);
    });

    it("saves the bookmark without a vector when the provider fails, then backfills it", async () => {
        const { backfillEmbeddings } = await import("./backfillEmbeddings");
        let canineId = "";

        embeddingState.fail = true;

        try {
            canineId = await saveSemanticBookmark({
                content: "canine",
                owner: semanticUserId,
                path: "canine",
                title: "Animals"
            });
        } finally {
            embeddingState.fail = false;
        }

        expect(await bookmarkIds("dog")).not.toContain(canineId);

        await backfillEmbeddings(false);

        expect((await bookmarkIds("dog"))[0]).toBe(canineId);
    });

    it("falls back to keyword matches when the query embedding fails", async () => {
        embeddingState.fail = true;

        try {
            expect(await bookmarkTitles("cat")).toEqual(["Cats"]);
        } finally {
            embeddingState.fail = false;
        }
    });

    it("keeps the bookmark when the provider returns the wrong vector size, then re-embeds it with --force", async () => {
        const { backfillEmbeddings } = await import("./backfillEmbeddings");
        let wrongSizeId = "";

        embeddingState.dimensions = 1024;

        try {
            wrongSizeId = await saveSemanticBookmark({
                content: "canine",
                owner: semanticUserId,
                path: "wrong-size",
                title: "Animals"
            });
        } finally {
            embeddingState.dimensions = embeddingDimensions;
        }

        expect(await bookmarkIds("dog")).not.toContain(wrongSizeId);

        await backfillEmbeddings(true);

        expect(await bookmarkIds("dog")).toContain(wrongSizeId);
    });
});

describe("semantic reading time filter", () => {
    it("applies the reading time filter to related matches", async () => {
        const { listBookmarks } = await import("./bookmarks");

        // Enough words for a reading time over 15 minutes (long)
        const longContentWords = 4000;

        await saveSemanticBookmark({
            content: `${"word ".repeat(longContentWords)}feline`,
            owner: semanticUserId,
            path: "long-feline",
            title: "Long article"
        });

        await saveSemanticBookmark({
            content: "feline",
            owner: semanticUserId,
            path: "short-feline",
            title: "Short article"
        });

        const page = await listBookmarks(
            {
                query: "cat",
                readingTime: "short",
                scope: "active"
            },
            semanticUserId
        );

        const relatedTitles = page.related.map((bookmark) => bookmark.title);

        expect(relatedTitles).toContain("Short article");
        expect(relatedTitles).not.toContain("Long article");
    });
});

const singlePageSize = 1;

describe("semantic pagination", () => {
    it("keeps semantic-only matches beside the first keyword page", async () => {
        const { listBookmarks } = await import("./bookmarks");

        await saveSemanticBookmark({
            content: null,
            owner: semanticUserId,
            path: "pagination-cat",
            title: "Cat alpha"
        });

        await saveSemanticBookmark({
            content: null,
            owner: semanticUserId,
            path: "pagination-cat-two",
            title: "Cat alpha two"
        });

        await saveSemanticBookmark({
            content: "feline",
            owner: semanticUserId,
            path: "pagination-animal",
            title: "Pagination animal"
        });

        const first = await listBookmarks(
            {
                limit: singlePageSize,
                query: "Cat alpha",
                scope: "active"
            },
            semanticUserId
        );

        expect(first.bookmarks).toHaveLength(singlePageSize);
        expect(first.related.map((bookmark) => bookmark.title)).toContain("Pagination animal");
        expect(first.related.map((bookmark) => bookmark.title)).not.toContain("Cat alpha");

        const cursor = first.nextCursor ? decodeBookmarkCursor(defaultSortBy, first.nextCursor) : null;
        const second = await listBookmarks(
            {
                cursor,
                limit: singlePageSize,
                query: "Cat alpha",
                scope: "active"
            },
            semanticUserId
        );

        expect(second.bookmarks).toHaveLength(singlePageSize);

        expect([...first.bookmarks, ...second.bookmarks].map((bookmark) => bookmark.title).sort()).toEqual([
            "Cat alpha",
            "Cat alpha two"
        ]);

        expect(second.related).toEqual([]);
    });
});

describe("bookmark edit embeddings", () => {
    it("re-embeds an edited title and keeps the vector when the provider fails", keepsEditedEmbeddingOnProviderFailure);
    it("skips the provider when an edit changes nothing", skipsEmbeddingOnUnchangedEdit);
    it("treats tag spelling and order as unchanged without calling the provider", skipsEmbeddingOnEquivalentTags);
});

describe("forced re-embedding", () => {
    it("clears vectors before re-embedding so a failed run leaves nothing stale", clearsStaleEmbeddings);
});
