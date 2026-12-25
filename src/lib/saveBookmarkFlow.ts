import { type FetchedPreview, fetchPreview, warmImageCache } from "./bookmarkPreview";
import { bookmarkExists, saveBookmark, updateBookmarkEmbedding } from "../db/bookmarks";
import { embed, embeddingInput } from "./embedding";
import type { SavedBookmark } from "./bookmark";
import { httpStatus } from "./httpStatus";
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

const saveInitialEmbedding = async (
    saved: SavedBookmark,
    { preview }: FetchedPreview,
    { tags, userId }: SaveBookmarkRequest
): Promise<void> => {
    const embedding = await embed(
        embeddingInput({
            content: preview?.content ?? null,
            description: saved.description,
            tags,
            title: saved.title
        }),
        userId
    );

    if (embedding) {
        await updateBookmarkEmbedding(saved.id, embedding, userId);
    }
};

const saveBookmarkFromUrl = async (request: SaveBookmarkRequest): Promise<SaveBookmarkOutcome> => {
    const { tags, url, userId } = request;
    const parsed = parseBookmarkUrl(url);

    if (!parsed) {
        return {
            status: "invalidUrl"
        };
    }

    const submittedUrl = normalizeBookmarkUrl(parsed);

    try {
        if (await bookmarkExists(submittedUrl, userId)) {
            return {
                status: "duplicate"
            };
        }
    } catch {
        return {
            status: "saveFailed"
        };
    }

    const fetched = await fetchPreview(userId, parsed);

    try {
        const saved = await saveBookmark({
            ...fetched,
            tagNames: tags,
            url: new URL(normalizeBookmarkUrl(fetched.url)),
            userId
        });

        if (!saved) {
            return {
                status: "duplicate"
            };
        }

        // 埋め込みAPIと画像の取得は秒単位でかかるため、保存応答を待たせずバックグラウンドで完了させる。
        void Promise.all([
            saveInitialEmbedding(saved, fetched, request),
            warmImageCache(userId, saved, fetched.xPost?.png ?? null)
        ]).catch((error: unknown) => {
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
