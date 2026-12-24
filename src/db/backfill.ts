import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { client, db } from "./index";
import { embed, embeddingInput, embeddingsEnabled } from "../lib/embedding";
import { bookmarks } from "./schema";
import { getPreview } from "../lib/preview";
import { readingTimeFromContent } from "../lib/articleContent";

/* oxlint-disable no-await-in-loop, react-doctor/async-await-in-loop -- 読了時間の計算は純粋な処理なので1行ずつ更新して進捗を単純に保つ。 */

const backfillReadingTimes = async (): Promise<number> => {
    const targets = await db
        .select({ content: bookmarks.content, id: bookmarks.id })
        .from(bookmarks)
        .where(and(isNull(bookmarks.readingTime), isNotNull(bookmarks.content)));

    for (const { content, id } of targets) {
        await db
            .update(bookmarks)
            .set({ readingTime: readingTimeFromContent(content) })
            .where(eq(bookmarks.id, id));
    }

    return targets.length;
};

/* oxlint-disable no-await-in-loop, react-doctor/async-await-in-loop -- Provider requests run one at a time to stay within rate limits. */

const backfillEmbeddings = async (force: boolean): Promise<void> => {
    if (!embeddingsEnabled) {
        throw new Error("EMBEDDING_API_KEY が設定されていないため、埋め込みを生成できません。");
    }

    if (force) {
        await db.update(bookmarks).set({ embedding: null });
    }

    const targets = await db
        .select({ id: bookmarks.id })
        .from(bookmarks)
        .where(force ? sql`true` : isNull(bookmarks.embedding));

    const failed: string[] = [];

    for (const { id } of targets) {
        const [row] = await db
            .select({
                content: bookmarks.content,
                description: bookmarks.description,
                title: bookmarks.title
            })
            .from(bookmarks)
            .where(eq(bookmarks.id, id));

        if (row) {
            const embedding = await embed(embeddingInput(row), "backfill");

            if (embedding) {
                await db.update(bookmarks).set({ embedding }).where(eq(bookmarks.id, id));
            } else {
                failed.push(id);
            }
        }
    }

    // oxlint-disable-next-line no-console -- A one-shot CLI script reports its result on stdout.
    console.log(
        `埋め込みを生成しました：${String(targets.length - failed.length)}件（失敗：${String(failed.length)}件）`
    );
};

/* oxlint-disable no-await-in-loop, react-doctor/async-await-in-loop -- Pages are refetched one at a time to stay polite to the origin servers. */

const backfillContents = async (): Promise<void> => {
    const targets = await db
        .select({
            id: bookmarks.id,
            title: bookmarks.title,
            url: bookmarks.url
        })
        .from(bookmarks)
        .where(isNull(bookmarks.content));

    const failed: string[] = [];

    for (const { id, title, url } of targets) {
        try {
            const { preview } = await getPreview(new URL(url));

            if (preview.content) {
                const updated = {
                    content: preview.content,
                    description: preview.description,
                    faviconUrl: preview.faviconUrl,
                    publishedAt: preview.publishedAt ?? null,
                    readingTime: readingTimeFromContent(preview.content),
                    siteName: preview.siteName,
                    thumbnailUrl: preview.thumbnailUrl
                } as const;

                const embedding = embeddingsEnabled
                    ? await embed(embeddingInput({ ...updated, title }), "backfill")
                    : null;

                await db
                    .update(bookmarks)
                    .set(
                        embedding
                            ? {
                                  ...updated,
                                  embedding
                              }
                            : updated
                    )
                    .where(eq(bookmarks.id, id));
            } else {
                failed.push(id);
            }
        } catch (error) {
            // oxlint-disable-next-line no-console -- A one-shot CLI script reports its result on stdout.
            console.warn("Page preview fetch failed:", url, error);

            failed.push(id);
        }
    }

    // oxlint-disable-next-line no-console -- A one-shot CLI script reports its result on stdout.
    console.log(
        `本文を再取得しました：${String(targets.length - failed.length)}件（失敗：${String(failed.length)}件）`
    );
};

if (import.meta.main) {
    if (process.argv.includes("--embeddings")) {
        await backfillEmbeddings(process.argv.includes("--force"));
    } else if (process.argv.includes("--contents")) {
        await backfillContents();
    }

    await client.end();
}

export { backfillEmbeddings, backfillReadingTimes };
