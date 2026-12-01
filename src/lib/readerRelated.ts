import type { SavedBookmark } from "./bookmark";
import { bookmarkClient } from "./bookmarkClient";

const loadRelatedBookmarks = async (id: string): Promise<SavedBookmark[]> => {
    const response = await bookmarkClient.api.bookmarks[":id"].related.$get({
        param: {
            id
        }
    });

    return response.ok ? response.json() : [];
};

export { loadRelatedBookmarks };
