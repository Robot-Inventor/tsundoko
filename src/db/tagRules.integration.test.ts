import { expect, it } from "vitest";
import { tagRules, tags } from "./schema";
import type { PreviewData } from "../lib/preview";
import type { TagRuleCondition } from "../lib/tags";
import { eq } from "drizzle-orm";
import { setupTestDatabase } from "./testDatabase";

const userId = "rule-owner";
const otherUserId = "other-rule-owner";
const expectedTagged = 2;
const expectedEmptyCount = 0;

const getDatabase = setupTestDatabase([userId, otherUserId]);

const createTag = async (name: string, owner = userId): Promise<string> =>
    getDatabase()
        .insert(tags)
        .values({ name, normalizedName: name.toLowerCase(), userId: owner })
        .returning({ id: tags.id })
        .then(([row]) => row.id);

const rule = (
    field: TagRuleCondition["field"],
    value: string,
    operator: TagRuleCondition["operator"] = "contains"
): TagRuleCondition => ({
    field,
    logic: "and",
    operator,
    value
});

const orRule = (field: TagRuleCondition["field"], value: string): TagRuleCondition => ({
    ...rule(field, value),
    logic: "or"
});

const makePreview = (overrides: Partial<PreviewData> = {}): PreviewData => ({
    content: null,
    description: null,
    faviconUrl: null,
    siteName: "example.com",
    thumbnailUrl: null,
    title: "default title",
    ...overrides
});

const save = async (url: string, preview: PreviewData, tagNames: string[] = []): Promise<string> => {
    const { saveBookmark } = await import("./bookmarks");
    const saved = await saveBookmark({ preview, tagNames, url: new URL(url), userId, xPost: null });
    if (!saved) throw new Error(`Bookmark was not saved: ${url}`);

    return saved.id;
};

const bookmarkTags = async (id: string): Promise<string[]> => {
    const { getBookmarkTags } = await import("./bookmarkTags");

    return (await getBookmarkTags([id], userId)).get(id) ?? [];
};

it("replaces and lists rules and guards tag ownership", async () => {
    const { listTagRules, replaceTagRules } = await import("./tagRules");
    const { TagRuleMergeError, listTags, updateTag } = await import("./tags");
    const tagId = await createTag("roundtrip");
    await createTag("merge-target");

    const rules = [rule("host", "example.com", "matches"), orRule("title", "京都")] as const;

    expect(await replaceTagRules(tagId, userId, rules)).toBe(true);
    expect(await listTagRules(tagId, userId)).toEqual(rules);
    expect(await listTags(userId)).toContainEqual({
        color: null,
        count: expectedEmptyCount,
        id: tagId,
        name: "roundtrip"
    });

    await expect(
        updateTag({
            color: null,
            id: tagId,
            name: "merge-target",
            userId
        })
    ).rejects.toThrow(TagRuleMergeError);

    expect(await listTagRules(tagId, userId)).toEqual(rules);
    expect(await replaceTagRules(tagId, otherUserId, [])).toBe(false);
    expect(await listTagRules(tagId, otherUserId)).toBeNull();
    expect(await listTagRules(crypto.randomUUID(), userId)).toBeNull();
});

it("applies a tag to matching bookmarks only, idempotently", async () => {
    const { applyTagRules, replaceTagRules } = await import("./tagRules");
    const tagId = await createTag("qiita");

    const first = await save("https://qiita.com/items/1", makePreview());
    const second = await save("https://qiita.com/items/2", makePreview());
    const unmatched = await save("https://other.test/qiita-like", makePreview());

    await replaceTagRules(tagId, userId, [rule("host", "qiita.com", "matches")]);

    expect(await applyTagRules(tagId, userId)).toBe(expectedTagged);
    expect(await bookmarkTags(first)).toEqual(["qiita"]);
    expect(await bookmarkTags(second)).toEqual(["qiita"]);
    expect(await bookmarkTags(unmatched)).toEqual([]);
    expect(await applyTagRules(tagId, userId)).toBeFalsy();
});

it("attaches rule tags on save and skips them when the tag limit is full", async () => {
    const { replaceTagRules } = await import("./tagRules");
    const { maxTagsPerBookmark } = await import("../lib/tags");
    const recipeId = await createTag("recipe");
    const sparseId = await createTag("sparse");
    const cappedId = await createTag("capped");

    await replaceTagRules(recipeId, userId, [rule("title", "Recipe")]);
    await replaceTagRules(sparseId, userId, [rule("content", "広告", "notContains")]);
    await replaceTagRules(cappedId, userId, [rule("title", "Capped")]);
    const cooking = makePreview({ content: "今日の献立。", title: "My Best Recipe" });
    const cooked = await save("https://example.com/cooking", cooking, ["manual"]);

    expect(await bookmarkTags(cooked)).toEqual(expect.arrayContaining(["manual", "recipe", "sparse"]));

    const manual = Array.from({ length: maxTagsPerBookmark }, (_unused, index) => `filler-${String(index)}`);
    const full = await save("https://example.com/capped", makePreview({ title: "A Capped Story" }), manual);

    expect(await bookmarkTags(full)).toHaveLength(maxTagsPerBookmark);
});

it("removes rules when their tag is deleted", async () => {
    const { listTagRules, replaceTagRules } = await import("./tagRules");
    const { deleteTag } = await import("./tags");

    const tagId = await createTag("doomed");
    await replaceTagRules(tagId, userId, [rule("host", "example.com", "matches")]);

    expect(await deleteTag(tagId, userId)).toBe(true);

    expect(await listTagRules(tagId, userId)).toBeNull();
    expect(await getDatabase().select().from(tagRules).where(eq(tagRules.tagId, tagId))).toEqual([]);
});
