import type { SavedBookmark } from "../lib/bookmark";

const saveTestBookmark = async (userId: string, path: string, tagNames: string[] = []): Promise<SavedBookmark> => {
    const { saveBookmark } = await import("./bookmarks");
    const saved = await saveBookmark({
        preview: null,
        tagNames,
        url: new URL(`https://example.com/${path}`),
        userId,
        xPost: null
    });

    if (!saved) throw new Error(`Bookmark was not saved: ${path}`);

    return saved;
};

export { saveTestBookmark };
