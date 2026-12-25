import { expect, it } from "vitest";
import type { SavedBookmark } from "../lib/bookmark";
import type { TagSummary } from "../lib/tags";
import { saveTestBookmark } from "./bookmarkFixture";
import { setupTestDatabase } from "./testDatabase";

const userId = "tag-owner";
const otherUserId = "other-tag-owner";
const missingTagId = "00000000-0000-4000-8000-000000000000";

setupTestDatabase([userId, otherUserId]);

const findTag = async (name: string, owner = userId): Promise<TagSummary> => {
    const { listTags } = await import("./tags");
    const tag = (await listTags(owner)).find((candidate) => candidate.name === name);
    if (!tag) throw new Error(`Tag not found: ${name}`);

    return tag;
};

const saveTaggedBookmark = async (path: string, tagNames: string[], owner = userId): Promise<string> =>
    (await saveTestBookmark(owner, path, tagNames)).id;

const activeBookmarks = async (): Promise<SavedBookmark[]> => {
    const { listBookmarks } = await import("./bookmarks");

    return (await listBookmarks({ query: "", scope: "active" }, userId)).bookmarks;
};

const findBookmark = async (id: string): Promise<SavedBookmark | undefined> =>
    (await activeBookmarks()).find((bookmark) => bookmark.id === id);

const updateAsUser = async (
    id: string,
    name: string,
    color: string | null
): Promise<{ color: string | null; id: string; name: string } | null> =>
    (await import("./tags")).updateTag({ color, id, name, userId });

it("renames a tag and every bookmark that uses it", async () => {
    const first = await saveTaggedBookmark("rename-one", ["RenameMe"]);
    const second = await saveTaggedBookmark("rename-two", ["RenameMe"]);
    const tag = await findTag("RenameMe");
    const updated = await updateAsUser(tag.id, "Renamed", "#30a46c");

    expect(updated?.color).toBe("#30a46c");
    expect(updated?.id).toBe(tag.id);
    expect(updated?.name).toBe("Renamed");
    expect(await findTag("Renamed")).toMatchObject({ color: "#30a46c", count: 2 });

    const tagsByBookmark = new Map((await activeBookmarks()).map((bookmark) => [bookmark.id, bookmark.tags]));

    expect(tagsByBookmark.get(first)).toEqual(["Renamed"]);
    expect(tagsByBookmark.get(second)).toEqual(["Renamed"]);
});

it("merges into an existing tag and keeps the target's color", async () => {
    const { listTags } = await import("./tags");
    const moved = await saveTaggedBookmark("merge-source", ["MergeFrom"]);
    await saveTaggedBookmark("merge-target", ["MergeInto"]);
    const source = await findTag("MergeFrom");
    const target = await findTag("MergeInto");
    const updated = await updateAsUser(target.id, "MergeInto", "#e93d82");

    expect(updated?.color).toBe("#e93d82");
    expect(updated?.id).toBe(target.id);
    expect(updated?.name).toBe("MergeInto");

    const merged = await updateAsUser(source.id, "mergeinto", "#1e3a8a");

    expect(merged?.color).toBe("#e93d82");
    expect(merged?.id).toBe(target.id);
    expect(merged?.name).toBe("MergeInto");
    expect(await findTag("MergeInto")).toMatchObject({ color: "#e93d82", count: 2 });
    expect((await listTags(userId)).map((candidate) => candidate.name)).not.toContain("MergeFrom");
    expect((await findBookmark(moved))?.tags).toEqual(["MergeInto"]);
});

it("removes a tag without deleting its bookmarks", async () => {
    const { deleteTag, listTags } = await import("./tags");
    const bookmarkId = await saveTaggedBookmark("delete-me", ["DeleteMe"]);
    const tag = await findTag("DeleteMe");

    expect(await deleteTag(tag.id, userId)).toBe(true);

    expect((await findBookmark(bookmarkId))?.tags).toEqual([]);
    expect((await listTags(userId)).map((candidate) => candidate.name)).not.toContain("DeleteMe");
});

it("only changes tags owned by the user", async () => {
    const { deleteTag, listTags } = await import("./tags");
    await saveTaggedBookmark("owned", ["Owned"]);
    await saveTaggedBookmark("other-owned", ["OtherOwned"], otherUserId);
    const others = await findTag("OtherOwned", otherUserId);

    expect(await updateAsUser(others.id, "Stolen", null)).toBeNull();
    expect(await deleteTag(others.id, userId)).toBe(false);
    expect(await updateAsUser(missingTagId, "Missing", null)).toBeNull();
    expect((await listTags(otherUserId)).map((candidate) => candidate.name)).toContain("OtherOwned");
    expect((await listTags(userId)).map((candidate) => candidate.name)).toContain("Owned");
});
