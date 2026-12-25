import { type SQL, and, eq, exists, isNotNull, or, sql } from "drizzle-orm";
import { type TagSummary, tagNameKey } from "../lib/tags";
import { bookmarkTags, tagRules, tags } from "./schema";
import { db } from "./index";

const listTags = async (userId: string): Promise<TagSummary[]> =>
    db
        .select({
            color: tags.color,
            count: sql<number>`count(${bookmarkTags.bookmarkId})::int`,
            id: tags.id,
            name: tags.name
        })
        .from(tags)
        .leftJoin(bookmarkTags, eq(bookmarkTags.tagId, tags.id))
        .where(
            and(
                eq(tags.userId, userId),
                or(
                    isNotNull(bookmarkTags.bookmarkId),
                    exists(db.select({ id: tagRules.id }).from(tagRules).where(eq(tagRules.tagId, tags.id)))
                )
            )
        )
        .groupBy(tags.id, tags.name, tags.color);

interface TagUpdate {
    color: string | null;
    id: string;
    name: string;
    userId: string;
}

interface TagUpdateResult {
    color: string | null;
    id: string;
    name: string;
}

class TagRuleMergeError extends Error {}

const ownTag = (id: string, userId: string): SQL | undefined => and(eq(tags.id, id), eq(tags.userId, userId));

const updateTag = async ({ color, id, name, userId }: TagUpdate): Promise<TagUpdateResult | null> =>
    db.transaction(async (tx) => {
        const [source] = await tx.select({ id: tags.id }).from(tags).where(ownTag(id, userId)).for("update");

        if (!source) return null;

        const normalizedName = tagNameKey(name);
        const [target] = await tx
            .select({
                color: tags.color,
                id: tags.id,
                name: tags.name
            })
            .from(tags)
            .where(and(eq(tags.userId, userId), eq(tags.normalizedName, normalizedName)));

        if (target && target.id !== id) {
            const [rule] = await tx.select({ id: tagRules.id }).from(tagRules).where(eq(tagRules.tagId, id));

            if (rule) {
                throw new TagRuleMergeError("Clear the source tag's automatic tagging rules before merging.");
            }

            const links = await tx
                .select({ bookmarkId: bookmarkTags.bookmarkId })
                .from(bookmarkTags)
                .where(eq(bookmarkTags.tagId, id));

            if (links.length) {
                await tx
                    .insert(bookmarkTags)
                    .values(links.map(({ bookmarkId }) => ({ bookmarkId, tagId: target.id })))
                    .onConflictDoNothing();
            }

            await tx.delete(tags).where(eq(tags.id, id));

            return target;
        }

        await tx.update(tags).set({ color, name, normalizedName }).where(eq(tags.id, id));

        return {
            color,
            id,
            name
        };
    });

const deleteTag = async (id: string, userId: string): Promise<boolean> => {
    const [deleted] = await db.delete(tags).where(ownTag(id, userId)).returning({ id: tags.id });

    return Boolean(deleted);
};

export { deleteTag, listTags, TagRuleMergeError, updateTag };
