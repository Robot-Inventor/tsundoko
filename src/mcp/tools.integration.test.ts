import { callTool, collectSearchIds, otherUserId, pagerUserId, searchResult, userId } from "./toolsFixture";
import { describe, expect, it } from "vitest";
import { keepsMergeTarget, rejectsInvalidTagColor, updatesTagNameAndColor } from "./tagToolCases";
import { type } from "arktype";

const contentLimit = 100_000;
const longBodyLength = 100_005;

const getBookmarkResult = type({
    content: "string | null",
    id: "string"
});

describe("MCP bookmark tools", () => {
    it("searches only the token owner's bookmarks", async () => {
        const { saveBookmark } = await import("../db/bookmarks");

        await saveBookmark({
            preview: null,
            url: new URL("https://example.com/mine"),
            userId,
            xPost: null
        });

        await saveBookmark({
            preview: null,
            url: new URL("https://example.com/other"),
            userId: otherUserId,
            xPost: null
        });

        const results = await searchResult(["bookmarks:read"]);

        expect(results.bookmarks.map((bookmark) => bookmark.title)).toEqual(["example.com"]);
    });

    it("returns the article body from get_bookmark", async () => {
        const { saveBookmark } = await import("../db/bookmarks");
        const saved = await saveBookmark({
            preview: {
                content: "Article body",
                description: null,
                faviconUrl: null,
                siteName: "Example",
                thumbnailUrl: null,
                title: "With body"
            },
            url: new URL("https://example.com/body"),
            userId,
            xPost: null
        });

        if (!saved) {
            throw new Error("Bookmark was not saved.");
        }

        const body = await callTool("get_bookmark", { id: saved.id }, { scopes: ["bookmarks:read"] });
        const parsed = getBookmarkResult(JSON.parse(body.result?.content?.[0]?.text ?? "{}"));

        if (parsed instanceof type.errors) {
            throw new Error("Unexpected bookmark response.");
        }

        expect(parsed).toMatchObject({ content: "Article body", id: saved.id });
    });

    it("reaches bookmarks beyond one page", async () => {
        const { saveBookmark } = await import("../db/bookmarks");
        const bookmarkCount = 55;
        const pageSize = 20;
        const seeded = await Promise.all(
            [...Array(bookmarkCount).keys()].map((index) =>
                saveBookmark({
                    preview: null,
                    url: new URL(`https://example.com/page/${String(index)}`),
                    userId: pagerUserId,
                    xPost: null
                })
            )
        );

        const expectedIds = seeded
            .map((bookmark) => {
                if (!bookmark) {
                    throw new Error("Bookmark was not saved.");
                }

                return bookmark.id;
            })
            .sort();

        expect((await collectSearchIds(pageSize)).sort()).toEqual(expectedIds);
    });
});

describe("MCP bookmark mutations", () => {
    it("truncates a long article within the advertised limit", async () => {
        const { saveBookmark } = await import("../db/bookmarks");
        const saved = await saveBookmark({
            preview: {
                content: "x".repeat(longBodyLength),
                description: null,
                faviconUrl: null,
                siteName: "Example",
                thumbnailUrl: null,
                title: "Long"
            },
            url: new URL("https://example.com/long"),
            userId,
            xPost: null
        });

        if (!saved) {
            throw new Error("Bookmark was not saved.");
        }

        const body = await callTool("get_bookmark", { id: saved.id }, { scopes: ["bookmarks:read"] });
        const parsed = getBookmarkResult(JSON.parse(body.result?.content?.[0]?.text ?? "{}"));

        if (parsed instanceof type.errors || parsed.content === null) {
            throw new Error("Unexpected bookmark response.");
        }

        expect(parsed.content.length).toBe(contentLimit);
        expect(parsed.content).toContain("[Content truncated");
    });

    it("deletes with a delete token", async () => {
        const { saveBookmark } = await import("../db/bookmarks");
        const saved = await saveBookmark({
            preview: null,
            url: new URL("https://example.com/delete-me"),
            userId,
            xPost: null
        });

        if (!saved) {
            throw new Error("Bookmark was not saved.");
        }

        const body = await callTool(
            "delete_bookmark",
            { id: saved.id },
            { scopes: ["bookmarks:read", "bookmarks:write", "bookmarks:delete"] }
        );

        expect(body.result?.content?.[0]?.text).toContain('"deleted":true');
        expect((await searchResult(["bookmarks:read"])).bookmarks.some((bookmark) => bookmark.id === saved.id)).toBe(
            false
        );
    });

    it("refuses to delete with a write-only token", async () => {
        const body = await callTool(
            "delete_bookmark",
            { id: "0194f1c4-0000-7000-8000-000000000000" },
            { scopes: ["bookmarks:read", "bookmarks:write"] }
        );

        expect(body.error?.message).toContain("disabled");
    });
});

describe("MCP tag mutations", () => {
    it("updates a tag's name and color", updatesTagNameAndColor);
    it("keeps the merge target when a rename matches it", keepsMergeTarget);
    it("rejects an invalid tag color", rejectsInvalidTagColor);
});
