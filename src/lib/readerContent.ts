import type { SavedBookmark } from "./bookmark";
import { bookmarkClient } from "./bookmarkClient";
import { idParam } from "./authFetch";

type ReaderContent = SavedBookmark & { content: string | null };

const loadReaderContent = async (id: string): Promise<ReaderContent | null> => {
    const response = await bookmarkClient.api.bookmarks[":id"].content.$get(idParam(id));

    return response.ok ? response.json() : null;
};

export { type ReaderContent, loadReaderContent };
