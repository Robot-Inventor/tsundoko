import { expect, it } from "vitest";
import type { SavedBookmark } from "../lib/bookmark";
import { saveTestBookmark } from "./bookmarkFixture";
import { setupTestDatabase } from "./testDatabase";

const userId = "editor";
const otherUserId = "other-editor";

setupTestDatabase([userId, otherUserId]);

const updateAsUser = async (id: string, title: string, tags: string[]): Promise<SavedBookmark | null> =>
    (await import("./bookmarkUpdate")).updateBookmark({ id, tags, title, userId });

const listActive = async (tag?: string): Promise<SavedBookmark[]> => {
    const { listBookmarks } = await import("./bookmarks");

    return (await listBookmarks({ query: "", scope: "active", tag }, userId)).bookmarks;
};

const findListed = async (id: string): Promise<SavedBookmark | undefined> =>
    (await listActive()).find((bookmark) => bookmark.id === id);

it("updates the title and replaces its tags", async () => {
    const { listTags } = await import("./tags");
    const saved = await saveTestBookmark(userId, "edit-one", ["Work", "Review"]);
    const updated = await updateAsUser(saved.id, "Edited title", ["Review", "News"]);

    expect(updated?.title).toBe("Edited title");
    expect(updated?.tags).toEqual(["Review", "News"]);

    const listed = await findListed(saved.id);

    expect(listed?.title).toBe("Edited title");
    expect(listed?.tags).toEqual(["News", "Review"]);
    expect(await listActive("work")).toEqual([]);
    expect((await listTags(userId)).map((tag) => tag.name)).not.toContain("Work");
});

it("refuses to update another user's bookmark", async () => {
    const { updateBookmark } = await import("./bookmarkUpdate");
    const saved = await saveTestBookmark(userId, "edit-private");

    expect(
        await updateBookmark({
            id: saved.id,
            tags: [],
            title: "Hijacked",
            userId: otherUserId
        })
    ).toBeNull();

    expect((await findListed(saved.id))?.title).toBe(saved.title);
});

it("clears every tag when the new list is empty", async () => {
    const saved = await saveTestBookmark(userId, "edit-clear", ["Solo"]);
    const updated = await updateAsUser(saved.id, saved.title, []);

    expect(updated?.tags).toEqual([]);
});
