import { type TestDatabase, containerTimeoutMs, startTestDatabase } from "./testDatabase";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { tagRules, tags, user } from "./schema";
import type { PreviewData } from "../lib/preview";
import type { TagRuleCondition } from "../lib/tagRuleMatcher";
import { eq } from "drizzle-orm";

const userId = "rule-owner";
const otherUserId = "other-rule-owner";
const expectedTagged = 2;

const state: { current?: TestDatabase } = {};

const getSetup = (): TestDatabase => {
    if (!state.current) {
        throw new Error("テスト用データベースが起動していません。");
    }

    return state.current;
};

beforeAll(async () => {
    const setup = await startTestDatabase();

    await setup.database.insert(user).values([
        {
            createdAt: new Date(),
            email: "rule-owner@example.com",
            id: userId,
            name: "Rule Owner",
            updatedAt: new Date()
        },
        {
            createdAt: new Date(),
            email: "other-rule-owner@example.com",
            id: otherUserId,
            name: "Other Rule Owner",
            updatedAt: new Date()
        }
    ]);

    process.env.BETTER_AUTH_SECRET = "test-secret-at-least-thirty-two-characters";
    process.env.BETTER_AUTH_URL = "http://localhost:3300";
    process.env.DATABASE_URL = setup.connectionUri;
    // Keep saves off the network even when the developer's own .env enables semantic search.
    delete process.env.EMBEDDING_API_KEY;
    process.env.ENABLE_SIGNUP = "false";

    state.current = setup;

    vi.resetModules();
}, containerTimeoutMs);

afterAll(async () => {
    await getSetup().client.end();
});

const createTag = async (name: string, owner = userId): Promise<string> => {
    const [row] = await getSetup()
        .database.insert(tags)
        .values({ name, normalizedName: name.toLowerCase(), userId: owner })
        .returning({ id: tags.id });

    return row.id;
};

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
    field,
    logic: "or",
    operator: "contains",
    value
});

const preview = (overrides: Partial<PreviewData> = {}): PreviewData => ({
    content: null,
    description: null,
    faviconUrl: null,
    siteName: "example.com",
    thumbnailUrl: null,
    title: "default title",
    ...overrides
});

const saveBookmarkWithPreview = async (url: string, value: PreviewData, tagNames: string[] = []): Promise<string> => {
    const { saveBookmark } = await import("./bookmarks");
    const saved = await saveBookmark({
        preview: value,
        tagNames,
        url: new URL(url),
        userId,
        xPost: null
    });

    if (!saved) {
        throw new Error(`Bookmark was not saved: ${url}`);
    }

    return saved.id;
};

const saveUrl = (url: string): Promise<string> => saveBookmarkWithPreview(url, preview());

const bookmarkTags = async (id: string): Promise<string[]> => {
    const { getBookmarkTags } = await import("./bookmarkTags");

    return (await getBookmarkTags([id], userId)).get(id) ?? [];
};

describe("tagRules", () => {
    it("replaces and lists rules and guards tag ownership", async () => {
        const { listTagRules, replaceTagRules } = await import("./tagRules");
        const { TagRuleMergeError, listTags, updateTag } = await import("./tags");
        const tagId = await createTag("roundtrip");

        await createTag("merge-target");

        const rules = [rule("host", "example.com", "matches"), orRule("title", "京都")] as const;

        expect(await replaceTagRules(tagId, userId, rules)).toBe(true);
        expect(await listTagRules(tagId, userId)).toEqual(rules);
        // ルール付きのタグはブックマーク0件でもナビに残す。
        expect(await listTags(userId)).toContainEqual({
            color: null,
            count: 0,
            id: tagId,
            name: "roundtrip"
        });

        // ルールを持つタグの統合は拒否し、ルールは残す。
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

        const first = await saveUrl("https://qiita.com/items/1");
        const second = await saveUrl("https://qiita.com/items/2");
        const unmatched = await saveUrl("https://other.test/qiita-like");

        await replaceTagRules(tagId, userId, [rule("host", "qiita.com", "matches")]);

        expect(await applyTagRules(tagId, userId)).toBe(expectedTagged);
        expect(await bookmarkTags(first)).toEqual(["qiita"]);
        expect(await bookmarkTags(second)).toEqual(["qiita"]);
        expect(await bookmarkTags(unmatched)).toEqual([]);

        // 既に付いているタグへの再適用は何も壊さない。
        expect(await applyTagRules(tagId, userId)).toBeFalsy();
    });

    it("attaches rule tags on save and skips them when the tag limit is full", async () => {
        const { replaceTagRules } = await import("./tagRules");
        const { maxTagsPerBookmark } = await import("../lib/tags");
        const recipeId = await createTag("recipe");
        const sparseId = await createTag("sparse");
        const cappedId = await createTag("capped");

        await replaceTagRules(recipeId, userId, [rule("title", "Recipe")]);
        // 本文が空でも「含まない」は一致とみなす。
        await replaceTagRules(sparseId, userId, [rule("content", "広告", "notContains")]);
        await replaceTagRules(cappedId, userId, [rule("title", "Capped")]);

        const cooked = await saveBookmarkWithPreview(
            "https://example.com/cooking",
            preview({ content: "今日の献立。", title: "My Best Recipe" }),
            ["manual"]
        );

        expect(await bookmarkTags(cooked)).toEqual(expect.arrayContaining(["manual", "recipe", "sparse"]));

        const manual = Array.from({ length: maxTagsPerBookmark }, (_unused, index) => `filler-${String(index)}`);
        const full = await saveBookmarkWithPreview(
            "https://example.com/capped",
            preview({ title: "A Capped Story" }),
            manual
        );

        expect(await bookmarkTags(full)).toHaveLength(maxTagsPerBookmark);
    });

    it("removes rules when their tag is deleted", async () => {
        const { listTagRules, replaceTagRules } = await import("./tagRules");
        const { deleteTag } = await import("./tags");
        const tagId = await createTag("doomed");

        await replaceTagRules(tagId, userId, [rule("host", "example.com", "matches")]);

        expect(await deleteTag(tagId, userId)).toBe(true);
        expect(await listTagRules(tagId, userId)).toBeNull();
        expect(await getSetup().database.select().from(tagRules).where(eq(tagRules.tagId, tagId))).toEqual([]);
    });
});
