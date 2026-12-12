/* oxlint-disable no-await-in-loop, react-doctor/async-await-in-loop -- Pages are refetched one at a time to stay polite to the origin servers. */

import { client, db } from "./index";
import { embed, embeddingInput, embeddingsEnabled } from "../lib/embedding";
import { eq, isNull } from "drizzle-orm";
import { bookmarks } from "./schema";
import { getPreview } from "../lib/preview";
import { readingTimeFromContent } from "../lib/readingTime";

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
    await backfillContents();
    await client.end();
}

export { backfillContents };
