import { expect, it } from "vitest";
import type { SavedBookmark } from "../lib/bookmark";
import { saveTestBookmark } from "./bookmarkFixture";
import { setupTestDatabase } from "./testDatabase";

const oneBookmark = 1;
const noBookmarks = 0;
const userId = "user-a";
const otherUserId = "user-b";

setupTestDatabase([userId, otherUserId]);

const active = async (owner: string, tag?: string): Promise<SavedBookmark[]> => {
    const { listBookmarks } = await import("./bookmarks");

    return (await listBookmarks({ query: "", scope: "active", tag }, owner)).bookmarks;
};

it("keeps bookmarks private to their owner", async () => {
    await saveTestBookmark(userId, "one");

    expect(await active(userId)).toHaveLength(oneBookmark);
    expect(await active(otherUserId)).toHaveLength(noBookmarks);
});

it("allows the same URL for different users", async () => {
    const { bookmarkExists } = await import("./bookmarks");
    const url = "https://example.com/shared";

    expect(await bookmarkExists(url, userId)).toBe(false);

    await saveTestBookmark(userId, "shared");
    await saveTestBookmark(otherUserId, "shared");

    expect(await bookmarkExists(url, userId)).toBe(true);
    expect(await bookmarkExists(url, otherUserId)).toBe(true);
});

it("refuses reads and changes through another user's id", async () => {
    const { deleteBookmark, getBookmarkImageUrls, setBookmarkArchived } = await import("./bookmarks");
    const { id } = await saveTestBookmark(userId, "private");

    expect(await getBookmarkImageUrls(id, otherUserId)).toBeNull();
    expect(await setBookmarkArchived(id, new Date(), otherUserId)).toBeNull();
    expect(await deleteBookmark(id, otherUserId)).toBe(false);
    expect(await getBookmarkImageUrls(id, userId)).not.toBeNull();
});

it("attaches reusable tags with their first spelling", async () => {
    const first = await saveTestBookmark(userId, "tag-first", ["  Work  ", "work", " Review "]);
    const second = await saveTestBookmark(userId, "tag-second", ["WORK", "News"]);

    expect(first.tags).toEqual(["Work", "Review"]);
    expect(second.tags).toEqual(["Work", "News"]);

    const saved = await active(userId);

    expect(saved.find((bookmark) => bookmark.id === first.id)?.tags).toEqual(["Review", "Work"]);
});

it("filters by tag without exposing another user's tags", async () => {
    const { listTags } = await import("./tags");
    const saved = await saveTestBookmark(userId, "tag-private", ["PrivateTag"]);

    expect((await active(userId, "privatetag")).map((bookmark) => bookmark.id)).toEqual([saved.id]);
    expect(await active(otherUserId, "PrivateTag")).toEqual([]);

    const privateTag = (await listTags(userId)).find((tag) => tag.name === "PrivateTag");

    expect(privateTag).toMatchObject({ color: null, count: oneBookmark });
    expect(await listTags(otherUserId)).toEqual([]);
});

it("matches a tag name in keyword search", async () => {
    const { listBookmarks } = await import("./bookmarks");
    const saved = await saveTestBookmark(userId, "tag-search", ["FindableTag"]);
    const page = await listBookmarks({ query: "findable", scope: "active" }, userId);

    expect(page.bookmarks.map((bookmark) => bookmark.id)).toContain(saved.id);
});
