import { type SavedBookmark, httpStatus } from "./bookmark";
import { bookmarkExists, saveBookmark, updateBookmarkEmbedding } from "../db/bookmarks";
import { embed, embeddingInput } from "./embedding";
import { fetchPreview, warmImageCache } from "./bookmarkPreview";
import type { PreviewData } from "./preview";
import type { XPostThumbnail } from "./xPost";
import { normalizeBookmarkUrl } from "./normalizeBookmarkUrl";
import { parseBookmarkUrl } from "./bookmarkUrl";

type SaveBookmarkOutcome =
    | { bookmark: SavedBookmark; status: "created" }
    | { status: "duplicate" | "invalidUrl" | "saveFailed" };

interface SaveBookmarkRequest {
    tags: string[];
    url: string;
    userId: string;
}

const finalizeBookmark = async ({
    preview,
    saved,
    tagNames,
    userId,
    xPost
}: {
    preview: PreviewData | null;
    saved: SavedBookmark;
    tagNames: string[];
    userId: string;
    xPost: XPostThumbnail | null;
}): Promise<void> => {
    const [embedding] = await Promise.all([
        embed(
            embeddingInput({
                content: preview?.content ?? null,
                description: saved.description,
                tags: tagNames,
                title: saved.title
            }),
            userId
        ),
        warmImageCache(
            userId,
            {
                faviconUrl: saved.faviconUrl,
                hostname: new URL(saved.url).hostname,
                id: saved.id,
                thumbnailUrl: saved.thumbnailUrl
            },
            xPost?.png ?? null
        )
    ]);

    if (embedding) {
        await updateBookmarkEmbedding(saved.id, embedding, userId);
    }
};

const saveBookmarkFromUrl = async ({ tags, url, userId }: SaveBookmarkRequest): Promise<SaveBookmarkOutcome> => {
    const parsed = parseBookmarkUrl(url);

    if (!parsed) {
        return {
            status: "invalidUrl"
        };
    }

    const submittedUrl = new URL(normalizeBookmarkUrl(parsed));

    try {
        if (await bookmarkExists(submittedUrl.href, userId)) {
            return {
                status: "duplicate"
            };
        }
    } catch {
        return {
            status: "saveFailed"
        };
    }

    const { preview, url: resolvedUrl, xPost } = await fetchPreview(userId, parsed);

    try {
        const saved = await saveBookmark({
            preview,
            tagNames: tags,
            url: new URL(normalizeBookmarkUrl(resolvedUrl)),
            userId,
            xPost
        });

        if (!saved) {
            return {
                status: "duplicate"
            };
        }

        // 埋め込みAPIと画像の取得は秒単位でかかるため、保存応答を待たせずバックグラウンドで完了させる。
        void finalizeBookmark({ preview, saved, tagNames: tags, userId, xPost }).catch((error: unknown) => {
            // oxlint-disable-next-line no-console -- Server-side diagnostics are console's legitimate use.
            console.warn("Bookmark finalization failed:", error);
        });

        return {
            bookmark: saved,
            status: "created"
        };
    } catch {
        return {
            status: "saveFailed"
        };
    }
};

const saveBookmarkOutcomeStatus = {
    duplicate: httpStatus.conflict,
    invalidUrl: httpStatus.badRequest,
    saveFailed: httpStatus.internalServerError
} as const satisfies Record<Exclude<SaveBookmarkOutcome["status"], "created">, number>;

export { saveBookmarkFromUrl, saveBookmarkOutcomeStatus };
