import { callTool, collectSearchIds, otherUserId, pagerUserId, searchResult, userId } from "./toolsFixture";
import { expect, it } from "vitest";
import { keepsMergeTarget, rejectsInvalidTagColor, updatesTagNameAndColor } from "./tagToolCases";
import type { PreviewData } from "../lib/preview";
import type { SavedBookmark } from "../lib/bookmark";
import { type } from "arktype";

const contentLimit = 100_000;
const longBodyLength = 100_005;
const readScopes: string[] = ["bookmarks:read"];
const writeScopes: string[] = ["bookmarks:read", "bookmarks:write"];
const deleteScopes: string[] = [...writeScopes, "bookmarks:delete"];

const getBookmarkResult = type({
    content: "string | null",
    id: "string"
});

const makePreview = (overrides: Partial<PreviewData> = {}): PreviewData => ({
    content: null,
    description: null,
    faviconUrl: null,
    siteName: "Example",
    thumbnailUrl: null,
    title: "example.com",
    ...overrides
});

const saveWithPreview = async (preview: PreviewData | null, path: string, owner = userId): Promise<SavedBookmark> => {
    const { saveBookmark } = await import("../db/bookmarks");
    const url = new URL(`https://example.com/${path}`);
    const saved = await saveBookmark({ preview, url, userId: owner, xPost: null });

    if (!saved) throw new Error("Bookmark was not saved.");

    return saved;
};

const readBookmark = async (id: string): Promise<typeof getBookmarkResult.infer> => {
    const body = await callTool("get_bookmark", { id }, { scopes: readScopes });

    return getBookmarkResult.assert(JSON.parse(body.result?.content?.[0]?.text ?? "{}"));
};

it("searches only the token owner's bookmarks", async () => {
    await saveWithPreview(null, "mine");
    await saveWithPreview(null, "other", otherUserId);

    const titles = (await searchResult(readScopes)).bookmarks.map((bookmark) => bookmark.title);

    expect(titles).toEqual(["example.com"]);
});

it("returns the article body from get_bookmark", async () => {
    const saved = await saveWithPreview(makePreview({ content: "Article body", title: "With body" }), "body");

    expect(await readBookmark(saved.id)).toMatchObject({ content: "Article body", id: saved.id });
});

it("reaches bookmarks beyond one page", async () => {
    const bookmarkCount = 55;
    const pageSize = 20;
    const seeded = await Promise.all(
        [...Array(bookmarkCount).keys()].map((index) => saveWithPreview(null, `page/${String(index)}`, pagerUserId))
    );

    expect((await collectSearchIds(pageSize)).sort()).toEqual(seeded.map((bookmark) => bookmark.id).sort());
});

it("truncates a long article within the advertised limit", async () => {
    const saved = await saveWithPreview(makePreview({ content: "x".repeat(longBodyLength), title: "Long" }), "long");
    const parsed = await readBookmark(saved.id);

    if (parsed.content === null) throw new Error("Unexpected bookmark response.");

    expect(parsed.content.length).toBe(contentLimit);
    expect(parsed.content).toContain("[Content truncated");
});

it("deletes with a delete token", async () => {
    const saved = await saveWithPreview(null, "delete-me");
    const body = await callTool("delete_bookmark", { id: saved.id }, { scopes: deleteScopes });

    expect(body.result?.content?.[0]?.text).toContain('"deleted":true');

    const remaining = (await searchResult(readScopes)).bookmarks.some((bookmark) => bookmark.id === saved.id);

    expect(remaining).toBe(false);
});

it("refuses to delete with a write-only token", async () => {
    const body = await callTool(
        "delete_bookmark",
        { id: "0194f1c4-0000-7000-8000-000000000000" },
        { scopes: writeScopes }
    );

    expect(body.error?.message).toContain("disabled");
});

it("updates a tag's name and color", updatesTagNameAndColor);

it("keeps the merge target when a rename matches it", keepsMergeTarget);

it("rejects an invalid tag color", rejectsInvalidTagColor);
