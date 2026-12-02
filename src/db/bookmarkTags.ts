import { type SQL, and, eq, exists, ilike, inArray, or, sql } from "drizzle-orm";
import { bookmarkTags, bookmarks, tags } from "./schema";
import { tagNameKey, trimTagName } from "../lib/tags";
import { db } from "./index";

type TagClient = Pick<typeof db, "insert" | "select">;

interface AttachTagsInput {
    bookmarkId: string;
    names: string[];
    userId: string;
}

const attachTags = async (client: TagClient, { bookmarkId, names, userId }: AttachTagsInput): Promise<string[]> => {
    if (!names.length) {
        return [];
    }

    const trimmed = names.map(trimTagName);
    const keys = Array.from(new Set(trimmed.map(tagNameKey)));

    await client
        .insert(tags)
        .values(
            trimmed.map((name) => ({
                name,
                normalizedName: tagNameKey(name),
                userId
            }))
        )
        .onConflictDoNothing({ target: [tags.userId, tags.normalizedName] });

    const created = await client
        .select({
            id: tags.id,
            name: tags.name,
            normalizedName: tags.normalizedName
        })
        .from(tags)
        .where(and(eq(tags.userId, userId), inArray(tags.normalizedName, keys)));

    const byKey = new Map(created.map((tag) => [tag.normalizedName, tag]));
    const values = keys.flatMap((key) => {
        const tag = byKey.get(key);

        return tag
            ? [
                  {
                      bookmarkId,
                      tagId: tag.id
                  }
              ]
            : [];
    });

    if (values.length) {
        // 再適用や重複タグ名で既存リンクの再挿入が起きても壊れないよう、衝突は無視する。
        await client.insert(bookmarkTags).values(values).onConflictDoNothing();
    }

    return keys.flatMap((key) => byKey.get(key)?.name ?? []);
};

const getBookmarkTags = async (ids: string[], userId: string): Promise<Map<string, string[]>> => {
    if (!ids.length) {
        return new Map();
    }

    const rows = await db
        .select({ bookmarkId: bookmarkTags.bookmarkId, name: tags.name })
        .from(bookmarkTags)
        .innerJoin(tags, eq(tags.id, bookmarkTags.tagId))
        .where(and(eq(tags.userId, userId), inArray(bookmarkTags.bookmarkId, ids)))
        .orderBy(tags.name);

    const byBookmark = new Map<string, string[]>();

    for (const row of rows) {
        const names = byBookmark.get(row.bookmarkId) ?? [];
        names.push(row.name);
        byBookmark.set(row.bookmarkId, names);
    }

    return byBookmark;
};

const bookmarkHasTag = (userId: string, condition: SQL): SQL =>
    exists(
        db
            .select({ bookmarkId: bookmarkTags.bookmarkId })
            .from(bookmarkTags)
            .innerJoin(tags, eq(tags.id, bookmarkTags.tagId))
            .where(and(eq(bookmarkTags.bookmarkId, bookmarks.id), eq(tags.userId, userId), condition))
    );

const tagFilterCondition = (tag: string, userId: string): SQL | undefined => {
    const key = tagNameKey(tag);

    return key ? bookmarkHasTag(userId, eq(tags.normalizedName, key)) : sql`true`;
};

const textSearchCondition = (pattern: string | null, userId: string): SQL | undefined => {
    if (!pattern) {
        return sql`true`;
    }

    return or(
        ilike(bookmarks.title, pattern),
        ilike(bookmarks.description, pattern),
        ilike(bookmarks.content, pattern),
        ilike(bookmarks.siteName, pattern),
        ilike(bookmarks.url, pattern),
        bookmarkHasTag(userId, ilike(tags.name, pattern))
    );
};

export { attachTags, getBookmarkTags, tagFilterCondition, textSearchCondition };
