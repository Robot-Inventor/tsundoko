import type { SavedBookmark } from "./bookmark";
import { bookmarkClient } from "./bookmarkClient";
import { httpStatus } from "./httpStatus";
import { idParam } from "./authFetch";

type ReaderContent = SavedBookmark & { content: string | null };

const loadReaderContent = async (id: string): Promise<ReaderContent | null> => {
    const response = await bookmarkClient.api.bookmarks[":id"].content.$get(idParam(id));

    if (response.status === httpStatus.notFound) {
        return null;
    }

    if (!response.ok) {
        throw new Error("Could not load reader content.");
    }

    return response.json();
};

export { type ReaderContent, loadReaderContent };
