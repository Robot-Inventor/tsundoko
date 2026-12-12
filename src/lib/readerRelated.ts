import type { SavedBookmark } from "./bookmark";
import { bookmarkClient } from "./bookmarkClient";
import { idParam } from "./authFetch";

const loadRelatedBookmarks = async (id: string): Promise<SavedBookmark[]> => {
    const response = await bookmarkClient.api.bookmarks[":id"].related.$get(idParam(id));

    return response.ok ? response.json() : [];
};

export { loadRelatedBookmarks };
