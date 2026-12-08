import {
    bookmarkIds,
    catDimension,
    dogDimension,
    embeddingOf,
    embeddingState,
    saveSemanticBookmark,
    selectedValue,
    semanticUserId,
    unsetValue
} from "./semanticSearchFixture";
import { expect } from "vitest";

const keepsEditedEmbeddingOnProviderFailure = async (): Promise<void> => {
    const [{ updateBookmark }, id] = await Promise.all([
        import("./bookmarkUpdate"),
        saveSemanticBookmark({
            content: null,
            owner: semanticUserId,
            path: "edit-vector",
            title: "Canine notes"
        })
    ]);

    await updateBookmark({
        id,
        tags: [],
        title: "Cat notes",
        userId: semanticUserId
    });

    const edited = await embeddingOf(id);

    expect(edited?.[catDimension]).toBe(selectedValue);
    expect(edited?.[dogDimension]).toBe(unsetValue);

    embeddingState.fail = true;

    try {
        await updateBookmark({
            id,
            tags: [],
            title: "Dog notes",
            userId: semanticUserId
        });
    } finally {
        embeddingState.fail = false;
    }

    const preserved = await embeddingOf(id);

    expect(preserved?.[catDimension]).toBe(selectedValue);
    expect(preserved?.[dogDimension]).toBe(unsetValue);
};

const skipsEmbeddingOnUnchangedEdit = async (): Promise<void> => {
    const [{ updateBookmark }, id] = await Promise.all([
        import("./bookmarkUpdate"),
        saveSemanticBookmark({
            content: null,
            owner: semanticUserId,
            path: "no-op-edit",
            title: "Cat notes"
        })
    ]);

    const requested = embeddingState.requests;

    await updateBookmark({
        id,
        tags: [],
        title: "Cat notes",
        userId: semanticUserId
    });

    expect(embeddingState.requests).toBe(requested);
};

const skipsEmbeddingOnEquivalentTags = async (): Promise<void> => {
    const [{ updateBookmark }, id] = await Promise.all([
        import("./bookmarkUpdate"),
        saveSemanticBookmark({
            content: null,
            owner: semanticUserId,
            path: "no-op-tags",
            tags: ["B", "A"],
            title: "Cat notes"
        })
    ]);

    const requested = embeddingState.requests;
    const updated = await updateBookmark({
        id,
        tags: ["a", "b"],
        title: "Cat notes",
        userId: semanticUserId
    });

    expect(embeddingState.requests).toBe(requested);
    expect(updated?.tags).toEqual(["A", "B"]);
};

const clearsStaleEmbeddings = async (): Promise<void> => {
    const [{ backfillEmbeddings }, dogId] = await Promise.all([
        import("./backfillEmbeddings"),
        saveSemanticBookmark({
            content: "canine",
            owner: semanticUserId,
            path: "force",
            title: "Animals"
        })
    ]);

    embeddingState.fail = true;

    try {
        await backfillEmbeddings(true);
    } finally {
        embeddingState.fail = false;
    }

    expect(await bookmarkIds("dog")).not.toContain(dogId);
};

export {
    clearsStaleEmbeddings,
    keepsEditedEmbeddingOnProviderFailure,
    skipsEmbeddingOnEquivalentTags,
    skipsEmbeddingOnUnchangedEdit
};
