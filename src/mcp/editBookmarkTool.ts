import { errorResult, rateLimitFailure, textResult } from "./toolResults";
import type { CallToolResult } from "@modelcontextprotocol/server";
import { bookmarkWriteLimiter } from "../lib/rateLimits";
import { getBookmarkMetadata } from "../db/bookmarkContent";
import { normalizeTagNames } from "../lib/tags";
import { updateBookmark } from "../db/bookmarkUpdate";
import type { updateBookmarkInput } from "./bookmarkToolInput";

const editBookmark = async (userId: string, input: typeof updateBookmarkInput.infer): Promise<CallToolResult> => {
    if (!("title" in input) && !("tags" in input)) {
        return errorResult("Provide a title or tags to update.");
    }

    const limited = await rateLimitFailure(bookmarkWriteLimiter, userId);

    if (limited) {
        return limited;
    }

    const existing = await getBookmarkMetadata(input.id, userId);

    if (!existing) {
        return errorResult("Bookmark not found.");
    }

    const providedTags = input.tags ?? null;
    const tags = providedTags === null ? existing.tags : normalizeTagNames(providedTags);

    if (!tags) {
        return errorResult("Invalid tags. Use at most 10 tags of 30 characters or fewer.");
    }

    const updated = await updateBookmark({
        id: input.id,
        tags,
        title: input.title ?? existing.title,
        userId
    });

    return updated ? textResult(updated) : errorResult("Bookmark not found.");
};

export { editBookmark };
