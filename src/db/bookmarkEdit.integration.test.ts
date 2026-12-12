import { describe, expect, it } from "vitest";
import { saveTestBookmark } from "./bookmarkFixture";
import { setupTestDatabase } from "./testDatabase";

const userId = "editor";
const otherUserId = "other-editor";

setupTestDatabase([userId, otherUserId]);

describe("bookmark editing", () => {
    it("updates the title and replaces its tags", async () => {
        const { listBookmarks } = await import("./bookmarks");
        const { updateBookmark } = await import("./bookmarkUpdate");
        const { listTags } = await import("./tags");
        const saved = await saveTestBookmark(userId, "edit-one", ["Work", "Review"]);

        const updated = await updateBookmark({
            id: saved.id,
            tags: ["Review", "News"],
            title: "Edited title",
            userId
        });

        expect(updated?.title).toBe("Edited title");
        expect(updated?.tags).toEqual(["Review", "News"]);

        const listed = (await listBookmarks({ query: "", scope: "active" }, userId)).bookmarks.find(
            (bookmark) => bookmark.id === saved.id
        );

        expect(listed?.title).toBe("Edited title");
        expect(listed?.tags).toEqual(["News", "Review"]);

        const removedTagMatches = (
            await listBookmarks(
                {
                    query: "",
                    scope: "active",
                    tag: "work"
                },
                userId
            )
        ).bookmarks;

        expect(removedTagMatches).toEqual([]);
        expect((await listTags(userId)).map((tag) => tag.name)).not.toContain("Work");
    });

    it("refuses to update another user's bookmark", async () => {
        const { listBookmarks } = await import("./bookmarks");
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

        const listed = (await listBookmarks({ query: "", scope: "active" }, userId)).bookmarks.find(
            (bookmark) => bookmark.id === saved.id
        );

        expect(listed?.title).toBe(saved.title);
    });

    it("clears every tag when the new list is empty", async () => {
        const { updateBookmark } = await import("./bookmarkUpdate");
        const saved = await saveTestBookmark(userId, "edit-clear", ["Solo"]);

        const updated = await updateBookmark({
            id: saved.id,
            tags: [],
            title: saved.title,
            userId
        });

        expect(updated?.tags).toEqual([]);
    });
});
