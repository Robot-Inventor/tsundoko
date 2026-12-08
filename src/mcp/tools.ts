import { addBookmarkInput, archiveBookmarkInput, bookmarkIdInput, updateBookmarkInput } from "./bookmarkToolInput";
import { deleteBookmark, setBookmarkArchived } from "../db/bookmarks";
import { editTag, updateTagInput } from "./tagTools";
import { errorResult, textResult, withRateLimit } from "./toolResults";
import { getBookmark, listRelatedBookmarks, listTagsForTool, searchBookmarks, searchInput } from "./readTools";
import { addBookmark } from "./addBookmarkTool";
import { bookmarkWriteLimiter } from "../lib/rateLimits";
import { editBookmark } from "./editBookmarkTool";

const setArchived = withRateLimit(bookmarkWriteLimiter, async (userId, id: string, archived: boolean) => {
    const updated = await setBookmarkArchived(id, archived ? new Date() : null, userId);

    return updated ? textResult(updated) : errorResult("Bookmark not found.");
});

const removeBookmark = withRateLimit(bookmarkWriteLimiter, async (userId, id: string) => {
    const deleted = await deleteBookmark(id, userId);

    return deleted ? textResult({ deleted: true, id }) : errorResult("Bookmark not found.");
});

export {
    addBookmark,
    addBookmarkInput,
    archiveBookmarkInput,
    bookmarkIdInput,
    editBookmark,
    editTag,
    getBookmark,
    listRelatedBookmarks,
    listTagsForTool,
    removeBookmark,
    searchBookmarks,
    searchInput,
    setArchived,
    updateBookmarkInput,
    updateTagInput
};
