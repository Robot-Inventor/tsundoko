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
import { expect, it } from "vitest";
import { decodeBookmarkCursor } from "../lib/bookmarkCache";
import { defaultSortBy } from "../lib/bookmark";
import { embeddingDimensions } from "./schema";

const save = async (path: string, title: string, content: string | null = null): Promise<string> =>
    saveSemanticBookmark({ content, owner: semanticUserId, path, title });

const saveOther = (path: string, title: string): Promise<string> =>
    saveSemanticBookmark({ content: null, owner: otherSemanticUserId, path, title });

it("appends matches from the embedding space after keyword matches", async () => {
    const { setBookmarkArchived } = await import("./bookmarks");

    await save("cats", "Cats");
    await save("feline", "Animals", "feline");
    await saveOther("other-cats", "Cats");

    const archivedId = await save("archived-cats", "Cats history");
    await setBookmarkArchived(archivedId, new Date(), semanticUserId);

    expect(await bookmarkTitles("cat")).toEqual(["Cats", "Animals"]);
});

it("saves the bookmark without a vector when the provider fails, then backfills it", async () => {
    const { backfillEmbeddings } = await import("./backfill");
    let canineId = "";

    embeddingState.fail = true;
    try {
        canineId = await save("canine", "Animals", "canine");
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
    const { backfillEmbeddings } = await import("./backfill");
    let wrongSizeId = "";

    embeddingState.dimensions = 1024;
    try {
        wrongSizeId = await save("wrong-size", "Animals", "canine");
    } finally {
        embeddingState.dimensions = embeddingDimensions;
    }

    expect(await bookmarkIds("dog")).not.toContain(wrongSizeId);

    await backfillEmbeddings(true);

    expect(await bookmarkIds("dog")).toContain(wrongSizeId);
});

it("applies the reading time filter to related matches", async () => {
    const { listBookmarks } = await import("./bookmarks");

    const longContentWords = 4000;

    await save("long-feline", "Long article", `${"word ".repeat(longContentWords)}feline`);
    await save("short-feline", "Short article", "feline");
    const filter = {
        query: "cat",
        readingTime: "short",
        scope: "active"
    } as const;

    const page = await listBookmarks(filter, semanticUserId);
    const relatedTitles = page.related.map((bookmark) => bookmark.title);

    expect(relatedTitles).toContain("Short article");
    expect(relatedTitles).not.toContain("Long article");
});

const singlePageSize = 1;

it("keeps semantic-only matches beside the first keyword page", async () => {
    const { listBookmarks } = await import("./bookmarks");

    await save("pagination-cat", "Cat alpha");
    await save("pagination-cat-two", "Cat alpha two");
    await save("pagination-animal", "Pagination animal", "feline");

    const filter = {
        limit: singlePageSize,
        query: "Cat alpha",
        scope: "active"
    } as const;

    const first = await listBookmarks(filter, semanticUserId);
    const firstRelated = first.related.map((bookmark) => bookmark.title);

    expect(first.bookmarks).toHaveLength(singlePageSize);
    expect(firstRelated).toContain("Pagination animal");
    expect(firstRelated).not.toContain("Cat alpha");

    const cursor = first.nextCursor ? decodeBookmarkCursor(defaultSortBy, first.nextCursor) : null;
    const second = await listBookmarks({ ...filter, cursor }, semanticUserId);
    const titles = [...first.bookmarks, ...second.bookmarks].map((bookmark) => bookmark.title).sort();

    expect(second.bookmarks).toHaveLength(singlePageSize);
    expect(titles).toEqual(["Cat alpha", "Cat alpha two"]);
    expect(second.related).toEqual([]);
});

it("re-embeds an edited title and keeps the vector when the provider fails", keepsEditedEmbeddingOnProviderFailure);

it("skips the provider when an edit changes nothing", skipsEmbeddingOnUnchangedEdit);

it("treats tag spelling and order as unchanged without calling the provider", skipsEmbeddingOnEquivalentTags);

it("clears vectors before re-embedding so a failed run leaves nothing stale", clearsStaleEmbeddings);
