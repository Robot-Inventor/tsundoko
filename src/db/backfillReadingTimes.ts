/* oxlint-disable no-await-in-loop, react-doctor/async-await-in-loop -- 読了時間の計算は純粋な処理なので1行ずつ更新して進捗を単純に保つ。 */
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { bookmarks } from "./schema";
import { db } from "./index";
import { readingTimeFromContent } from "../lib/readingTime";

// リーダーコンテンツがあるのに読了時間が未計算の行を埋める。起動ごとに呼ばれても冪等。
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

export { backfillReadingTimes };
