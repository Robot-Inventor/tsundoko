import { errorResult, textResult, withRateLimit } from "./toolResults";
import type { addBookmarkInput } from "./bookmarkToolInput";
import { bookmarkWriteLimiter } from "../lib/rateLimits";
import { normalizeTagNames } from "../lib/tags";
import { saveBookmarkFromUrl } from "../lib/saveBookmarkFlow";

const addBookmark = withRateLimit(bookmarkWriteLimiter, async (userId, input: typeof addBookmarkInput.infer) => {
    const tags = normalizeTagNames(input.tags ?? []);

    if (!tags) {
        return errorResult("Invalid tags. Use at most 10 tags of 30 characters or fewer.");
    }

    const outcome = await saveBookmarkFromUrl({ tags, url: input.url, userId });

    switch (outcome.status) {
        case "created":
            return textResult(outcome.bookmark);
        case "duplicate":
            return errorResult("That URL is already saved.");
        case "invalidUrl":
            return errorResult("Enter an http:// or https:// URL.");
        case "saveFailed":
            return errorResult("Could not save the bookmark.");
        default: {
            const unreachableOutcome: never = outcome;

            throw new Error(`Unknown save outcome: ${String(unreachableOutcome)}`);
        }
    }
});

export { addBookmark };
