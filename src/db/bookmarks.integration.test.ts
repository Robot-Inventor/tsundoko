import { describe, expect, it } from "vitest";
import { saveTestBookmark } from "./bookmarkFixture";
import { setupTestDatabase } from "./testDatabase";

const oneBookmark = 1;
const noBookmarks = 0;

const userId = "user-a";
const otherUserId = "user-b";

setupTestDatabase([userId, otherUserId]);

describe("bookmark ownership", () => {
    it("keeps bookmarks private to their owner", async () => {
        const { listBookmarks } = await import("./bookmarks");
        await saveTestBookmark(userId, "one");

        expect((await listBookmarks({ query: "", scope: "active" }, userId)).bookmarks).toHaveLength(oneBookmark);
        expect((await listBookmarks({ query: "", scope: "active" }, otherUserId)).bookmarks).toHaveLength(noBookmarks);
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
});

describe("bookmark tags", () => {
    it("attaches reusable tags with their first spelling", async () => {
        const { listBookmarks } = await import("./bookmarks");
        const first = await saveTestBookmark(userId, "tag-first", ["  Work  ", "work", " Review "]);
        const second = await saveTestBookmark(userId, "tag-second", ["WORK", "News"]);

        expect(first.tags).toEqual(["Work", "Review"]);
        expect(second.tags).toEqual(["Work", "News"]);

        const saved = (await listBookmarks({ query: "", scope: "active" }, userId)).bookmarks;
        expect(saved.find((bookmark) => bookmark.id === first.id)?.tags).toEqual(["Review", "Work"]);
    });

    it("filters by tag without exposing another user's tags", async () => {
        const { listBookmarks } = await import("./bookmarks");
        const { listTags } = await import("./tags");
        const saved = await saveTestBookmark(userId, "tag-private", ["PrivateTag"]);

        const filtered = (
            await listBookmarks(
                {
                    query: "",
                    scope: "active",
                    tag: "privatetag"
                },
                userId
            )
        ).bookmarks;

        expect(filtered.map((bookmark) => bookmark.id)).toEqual([saved.id]);

        expect(
            (
                await listBookmarks(
                    {
                        query: "",
                        scope: "active",
                        tag: "PrivateTag"
                    },
                    otherUserId
                )
            ).bookmarks
        ).toEqual([]);

        expect(await listTags(userId)).toContainEqual(
            expect.objectContaining({
                color: null,
                count: 1,
                name: "PrivateTag"
            })
        );

        expect(await listTags(otherUserId)).toEqual([]);
    });

    it("matches a tag name in keyword search", async () => {
        const { listBookmarks } = await import("./bookmarks");
        const saved = await saveTestBookmark(userId, "tag-search", ["FindableTag"]);
        const page = await listBookmarks({ query: "findable", scope: "active" }, userId);

        expect(page.bookmarks.map((bookmark) => bookmark.id)).toContain(saved.id);
    });
});
