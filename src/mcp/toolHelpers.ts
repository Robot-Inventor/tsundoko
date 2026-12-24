import { type RateLimitResult, bookmarkWriteLimiter } from "../lib/serverNetwork";
import { deleteBookmark, setBookmarkArchived } from "../db/bookmarks";
import type { CallToolResult } from "@modelcontextprotocol/server";

const textContent = (text: string): CallToolResult => ({
    content: [
        {
            text,
            type: "text"
        }
    ]
});

const textResult = (value: unknown): CallToolResult => textContent(JSON.stringify(value));

const errorResult = (message: string): CallToolResult => ({
    ...textContent(message),
    isError: true
});

const rateLimitFailure = async (
    limiter: (key: string) => Promise<RateLimitResult>,
    userId: string
): Promise<CallToolResult | null> => {
    const result = await limiter(userId);

    return result.allowed
        ? null
        : errorResult(`Rate limit exceeded. Retry after ${String(result.retryAfterSeconds)} seconds.`);
};

const withRateLimit =
    <TInput extends unknown[]>(
        limiter: (key: string) => Promise<RateLimitResult>,
        handler: (userId: string, ...input: TInput) => Promise<CallToolResult>
    ): ((userId: string, ...input: TInput) => Promise<CallToolResult>) =>
    async (userId, ...input) =>
        (await rateLimitFailure(limiter, userId)) ?? handler(userId, ...input);

const setArchived = withRateLimit(bookmarkWriteLimiter, async (userId, id: string, archived: boolean) => {
    const updated = await setBookmarkArchived(id, archived ? new Date() : null, userId);

    return updated ? textResult(updated) : errorResult("Bookmark not found.");
});

const removeBookmark = withRateLimit(bookmarkWriteLimiter, async (userId, id: string) => {
    const deleted = await deleteBookmark(id, userId);

    return deleted ? textResult({ deleted: true, id }) : errorResult("Bookmark not found.");
});

export { errorResult, rateLimitFailure, removeBookmark, setArchived, textResult, withRateLimit };
