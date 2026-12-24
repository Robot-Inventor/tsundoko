import { errorResult, textResult, withRateLimit } from "./toolHelpers";
import type { addBookmarkInput } from "./bookmarkToolInput";
import { bookmarkWriteLimiter } from "../lib/serverNetwork";
import { normalizeTagNames } from "../lib/tags";
import { saveBookmarkFromUrl } from "../lib/saveBookmarkFlow";

const failureMessages = {
    duplicate: "That URL is already saved.",
    invalidUrl: "Enter an http:// or https:// URL.",
    saveFailed: "Could not save the bookmark."
} as const;

const addBookmark = withRateLimit(bookmarkWriteLimiter, async (userId, input: typeof addBookmarkInput.infer) => {
    const tags = normalizeTagNames(input.tags ?? []);

    if (!tags) return errorResult("Invalid tags. Use at most 10 tags of 30 characters or fewer.");

    const outcome = await saveBookmarkFromUrl({ tags, url: input.url, userId });

    return outcome.status === "created" ? textResult(outcome.bookmark) : errorResult(failureMessages[outcome.status]);
});

export { addBookmark };
