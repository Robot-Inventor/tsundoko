import { type TagRuleCondition, type TagRuleInput, evaluateTagRules } from "../lib/tagRuleMatcher";
import { and, asc, count, eq, gt, inArray } from "drizzle-orm";
import { bookmarkTags, bookmarks, tagRules, tags } from "./schema";
import { maxTagsPerBookmark, tagNameKey } from "../lib/tags";
import { db } from "./index";

// attachTags と同じく、トランザクション内でも呼び出せるように必要な操作だけを受け取る。
type RuleClient = Pick<typeof db, "insert" | "select">;

const batchSize = 500;
const zero = 0;
const lastIndex = -1;

const listTagRules = async (tagId: string, userId: string): Promise<TagRuleCondition[] | null> => {
    const [tag] = await db
        .select({ id: tags.id })
        .from(tags)
        .where(and(eq(tags.id, tagId), eq(tags.userId, userId)));

    if (!tag) {
        return null;
    }

    const rows = await db
        .select({
            field: tagRules.field,
            logic: tagRules.logic,
            operator: tagRules.operator,
            value: tagRules.value
        })
        .from(tagRules)
        .where(eq(tagRules.tagId, tagId))
        .orderBy(asc(tagRules.position));

    return rows;
};

const replaceTagRules = async (
    tagId: string,
    userId: string,
    conditions: readonly TagRuleCondition[]
): Promise<boolean> =>
    db.transaction(async (tx) => {
        const [tag] = await tx
            .select({ id: tags.id })
            .from(tags)
            .where(and(eq(tags.id, tagId), eq(tags.userId, userId)))
            .for("update");

        if (!tag) {
            return false;
        }

        await tx.delete(tagRules).where(eq(tagRules.tagId, tagId));

        if (conditions.length) {
            await tx.insert(tagRules).values(
                conditions.map((condition, position) => ({
                    ...condition,
                    // 先頭条件の接続詞は意味を持たないため、常に「かつ」として保存する。
                    logic: position ? condition.logic : ("and" as const),
                    position,
                    tagId
                }))
            );
        }

        return true;
    });

// 1件のブックマークのタグ上限を守りながらリンクを追加し、実際に追加した件数を返す。
const linkTag = async (tagId: string, bookmarkIds: string[]): Promise<number> => {
    const counts = await db
        .select({ bookmarkId: bookmarkTags.bookmarkId, total: count() })
        .from(bookmarkTags)
        .where(inArray(bookmarkTags.bookmarkId, bookmarkIds))
        .groupBy(bookmarkTags.bookmarkId);

    const totals = new Map(counts.map(({ bookmarkId, total }) => [bookmarkId, total]));
    const eligible = bookmarkIds.filter((id) => (totals.get(id) ?? zero) < maxTagsPerBookmark);

    if (!eligible.length) {
        return zero;
    }

    const added = await db
        .insert(bookmarkTags)
        .values(eligible.map((bookmarkId) => ({ bookmarkId, tagId })))
        .onConflictDoNothing()
        .returning({ id: bookmarkTags.bookmarkId });

    return added.length;
};

const applyTagRules = async (tagId: string, userId: string): Promise<number | null> => {
    const conditions = await listTagRules(tagId, userId);

    if (!conditions) {
        return null;
    }

    if (!conditions.length) {
        return zero;
    }

    let tagged = zero;
    let cursor: string | null = null;

    for (;;) {
        // oxlint-disable-next-line no-await-in-loop -- 次バッチのカーソルが前の結果に依存するため、バッチは順次読む。
        const rows = await db
            .select({
                content: bookmarks.content,
                id: bookmarks.id,
                title: bookmarks.title,
                url: bookmarks.url
            })
            .from(bookmarks)
            .where(and(eq(bookmarks.userId, userId), ...(cursor ? [gt(bookmarks.id, cursor)] : [])))
            .orderBy(asc(bookmarks.id))
            .limit(batchSize);

        if (!rows.length) {
            break;
        }

        const matched = rows.filter((row) => evaluateTagRules(conditions, row)).map((row) => row.id);

        if (matched.length) {
            // oxlint-disable-next-line no-await-in-loop -- バッチ処理の中でリンクを逐次反映する。
            tagged += await linkTag(tagId, matched);
        }

        cursor = rows.at(lastIndex)?.id ?? null;

        if (rows.length < batchSize) {
            break;
        }
    }

    return tagged;
};

interface ApplyToBookmarkInput extends TagRuleInput {
    bookmarkId: string;
    // 保存時に手動で付けられたタグ。上限枠は手動タグを優先する。
    reservedNames: readonly string[];
    userId: string;
}

const applyTagRulesToBookmark = async (client: RuleClient, input: ApplyToBookmarkInput): Promise<string[]> => {
    const { bookmarkId, reservedNames, userId } = input;

    const rows = await client
        .select({
            field: tagRules.field,
            logic: tagRules.logic,
            name: tags.name,
            operator: tagRules.operator,
            position: tagRules.position,
            tagId: tags.id,
            value: tagRules.value
        })
        .from(tagRules)
        .innerJoin(tags, eq(tags.id, tagRules.tagId))
        .where(eq(tags.userId, userId))
        .orderBy(asc(tags.id), asc(tagRules.position))
        .for("key share", { of: tags });

    const byTag = new Map<string, { conditions: TagRuleCondition[]; name: string }>();

    for (const row of rows) {
        const group = byTag.get(row.tagId) ?? {
            conditions: [],
            name: row.name
        };

        group.conditions.push({
            field: row.field,
            logic: row.logic,
            operator: row.operator,
            value: row.value
        });

        byTag.set(row.tagId, group);
    }

    const reservedKeys = new Set(reservedNames.map(tagNameKey));
    const room = Math.max(maxTagsPerBookmark - reservedKeys.size, zero);
    const matched = [...byTag.entries()]
        .filter(([, { conditions }]) => evaluateTagRules(conditions, input))
        .map(([tagId, { name }]) => ({ name, tagId }))
        .filter(({ name }) => !reservedKeys.has(tagNameKey(name)))
        .slice(zero, room);

    if (matched.length) {
        await client
            .insert(bookmarkTags)
            .values(matched.map(({ tagId }) => ({ bookmarkId, tagId })))
            .onConflictDoNothing();
    }

    return matched.map(({ name }) => name);
};

export { applyTagRules, applyTagRulesToBookmark, listTagRules, replaceTagRules };
