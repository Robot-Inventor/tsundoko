// oxlint-disable import/max-dependencies -- The tool table wires storage, limits, and search helpers.
import { type SortBy, defaultSortBy, sortByValues } from "../lib/bookmarkSort";
import { bookmarkListLimiter, bookmarkWriteLimiter, tagListLimiter, tagWriteLimiter } from "../lib/rateLimits";
import { deleteBookmark, listBookmarks, setBookmarkArchived } from "../db/bookmarks";
import { getBookmarkMetadata, getBookmarkWithContent } from "../db/bookmarkContent";
import { isValidTagColor, normalizeTagNames } from "../lib/tags";
import { listTags, updateTag } from "../db/tags";
import type { CallToolResult } from "@modelcontextprotocol/server";
import type { RateLimitResult } from "../lib/rateLimit";
import { decodeBookmarkCursor } from "../lib/bookmarkCursor";
import { getRelatedBookmarks } from "../db/bookmarkRelated";
import { saveBookmarkFromUrl } from "../lib/saveBookmarkFlow";
import { type } from "arktype";
import { updateBookmark } from "../db/bookmarkUpdate";

const defaultSearchLimit = 20;
const maxSearchLimit = 50;
const minimumSearchLimit = 1;
const minimumTitleLength = 1;
const contentCharacterLimit = 100_000;

const searchInput = type({
    "cursor?": "string",
    "limit?": type("number.integer").atLeast(minimumSearchLimit).atMost(maxSearchLimit),
    "query?": "string",
    "readingTime?": '"long" | "medium" | "short"',
    "scope?": '"active" | "archived"',
    "sortBy?": type.enumerated(...sortByValues),
    "tag?": "string"
});

const bookmarkIdInput = type({ id: "string.uuid" });

const addBookmarkInput = type({ "tags?": "string[]", url: "string" });

const updateBookmarkInput = type({
    id: "string.uuid",
    "tags?": "string[]",
    "title?": type("string.trim").to(type("string").atLeastLength(minimumTitleLength))
});

const archiveBookmarkInput = type({ archived: "boolean", id: "string.uuid" });

const updateTagInput = type({
    color: "string | null",
    id: "string.uuid",
    name: "string"
});

const textResult = (value: unknown): CallToolResult => ({
    content: [
        {
            text: JSON.stringify(value),
            type: "text"
        }
    ]
});

const errorResult = (message: string): CallToolResult => ({
    content: [
        {
            text: message,
            type: "text"
        }
    ],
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

const searchBookmarks = withRateLimit(bookmarkListLimiter, async (userId, input: typeof searchInput.infer) => {
    const query = input.query?.trim() ?? "";
    const sortBy: SortBy = input.sortBy ?? defaultSortBy;
    // A search keeps its relevance order, so its cursor follows the default date sort.
    const cursor = input.cursor ? decodeBookmarkCursor(query ? defaultSortBy : sortBy, input.cursor) : null;

    if (input.cursor && !cursor) {
        return errorResult("Invalid cursor.");
    }

    return textResult(
        await listBookmarks(
            {
                cursor,
                limit: input.limit ?? defaultSearchLimit,
                query,
                readingTime: input.readingTime ?? null,
                scope: input.scope ?? "active",
                sortBy,
                tag: input.tag?.trim() ?? ""
            },
            userId
        )
    );
});

const getBookmark = withRateLimit(bookmarkListLimiter, async (userId, id: string) => {
    const bookmark = await getBookmarkWithContent(id, userId);

    if (!bookmark) {
        return errorResult("Bookmark not found.");
    }

    const body = bookmark.content;

    if (body === null || body.length <= contentCharacterLimit) {
        return textResult(bookmark);
    }

    const notice = `\n\n[Content truncated at ${String(contentCharacterLimit)} characters.]`;
    // oxlint-disable-next-line no-magic-numbers -- Zero is the start of the body.
    const truncated = body.slice(0, contentCharacterLimit - notice.length);

    return textResult({ ...bookmark, content: `${truncated}${notice}` });
});

const listTagsForTool = withRateLimit(tagListLimiter, async (userId) => textResult(await listTags(userId)));

const listRelatedBookmarks = withRateLimit(bookmarkListLimiter, async (userId, id: string) => {
    const related = await getRelatedBookmarks(id, userId);

    return related ? textResult(related) : errorResult("Bookmark not found.");
});

const editTag = withRateLimit(tagWriteLimiter, async (userId, input: typeof updateTagInput.infer) => {
    const [name] = normalizeTagNames([input.name]) ?? [];
    const color = input.color?.toLowerCase() ?? null;

    if (!name) {
        return errorResult("Invalid tag name.");
    }

    if (!isValidTagColor(color)) {
        return errorResult("Invalid color. Use a hex value like #12a594, or null to clear it.");
    }

    const updated = await updateTag({ color, id: input.id, name, userId });

    return updated ? textResult(updated) : errorResult("Tag not found.");
});

const addBookmark = withRateLimit(bookmarkWriteLimiter, async (userId, input: typeof addBookmarkInput.infer) => {
    const tags = normalizeTagNames(input.tags ?? []);

    if (!tags) {
        return errorResult("Invalid tags. Use at most 10 tags of 30 characters or fewer.");
    }

    const outcome = await saveBookmarkFromUrl({ tags, url: input.url, userId });

    // oxlint-disable-next-line default-case -- The status union is exhaustive.
    switch (outcome.status) {
        case "created":
            return textResult(outcome.bookmark);
        case "duplicate":
            return errorResult("That URL is already saved.");
        case "invalidUrl":
            return errorResult("Enter an http:// or https:// URL.");
        case "saveFailed":
            return errorResult("Could not save the bookmark.");
    }
});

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
