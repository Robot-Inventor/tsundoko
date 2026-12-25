import * as fixture from "./semanticSearchFixture";
import { expect } from "vitest";

const saveCaseBookmark = (path: string, title: string, content: string | null = null): Promise<string> =>
    fixture.saveSemanticBookmark({ content, owner: fixture.semanticUserId, path, title });

const editBookmarkTitle = async (id: string, title: string, tags?: string[]): Promise<{ tags: string[] } | null> => {
    const { updateBookmark } = await import("./bookmarkUpdate");

    return updateBookmark({ id, tags: tags ?? [], title, userId: fixture.semanticUserId });
};

const expectCatEmbedding = async (id: string): Promise<void> => {
    const embedding = await fixture.embeddingOf(id);

    expect(embedding?.[fixture.catDimension]).toBe(fixture.selectedValue);
    expect(embedding?.[fixture.dogDimension]).toBe(fixture.unsetValue);
};

const keepsEditedEmbeddingOnProviderFailure = async (): Promise<void> => {
    const id = await saveCaseBookmark("edit-vector", "Canine notes");

    await editBookmarkTitle(id, "Cat notes");

    await expectCatEmbedding(id);

    fixture.embeddingState.fail = true;

    try {
        await editBookmarkTitle(id, "Dog notes");
    } finally {
        fixture.embeddingState.fail = false;
    }

    await expectCatEmbedding(id);
};

const skipsEmbeddingOnUnchangedEdit = async (): Promise<void> => {
    const id = await saveCaseBookmark("no-op-edit", "Cat notes");

    const requested = fixture.embeddingState.requests;

    await editBookmarkTitle(id, "Cat notes");

    expect(fixture.embeddingState.requests).toBe(requested);
};

const skipsEmbeddingOnEquivalentTags = async (): Promise<void> => {
    const id = await saveCaseBookmark("no-op-tags", "Cat notes");

    await editBookmarkTitle(id, "Cat notes", ["B", "A"]);

    const requested = fixture.embeddingState.requests;
    const updated = await editBookmarkTitle(id, "Cat notes", ["a", "b"]);

    expect(fixture.embeddingState.requests).toBe(requested);
    expect(updated?.tags).toEqual(["A", "B"]);
};

const clearsStaleEmbeddings = async (): Promise<void> => {
    const [dogId, { backfillEmbeddings }] = await Promise.all([
        saveCaseBookmark("force", "Animals", "canine"),
        import("./backfill")
    ]);

    fixture.embeddingState.fail = true;

    try {
        await backfillEmbeddings(true);
    } finally {
        fixture.embeddingState.fail = false;
    }

    expect(await fixture.bookmarkIds("dog")).not.toContain(dogId);
};

export {
    clearsStaleEmbeddings,
    keepsEditedEmbeddingOnProviderFailure,
    skipsEmbeddingOnEquivalentTags,
    skipsEmbeddingOnUnchangedEdit
};
