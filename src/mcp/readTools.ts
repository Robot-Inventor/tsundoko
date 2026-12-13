import { bookmarkListLimiter, tagListLimiter } from "../lib/rateLimits";
import { defaultSortBy, listSortBy, sortByValues } from "../lib/bookmarkSort";
import { errorResult, textResult, withRateLimit } from "./toolResults";
import { maxSearchQueryLength, readingTimeValues } from "../lib/bookmark";
import { decodeBookmarkCursor } from "../lib/bookmarkCursor";
import { getBookmarkWithContent } from "../db/bookmarkContent";
import { getRelatedBookmarks } from "../db/bookmarkRelated";
import { listBookmarks } from "../db/bookmarks";
import { listTags } from "../db/tags";
import { type } from "arktype";

const defaultSearchLimit = 20;
const maxSearchLimit = 50;
const minimumSearchLimit = 1;
const contentCharacterLimit = 100_000;
const textStart = 0;

const searchInput = type({
    "cursor?": "string",
    "limit?": type("number.integer").atLeast(minimumSearchLimit).atMost(maxSearchLimit),
    "query?": type("string").atMostLength(maxSearchQueryLength),
    "readingTime?": type.enumerated(...readingTimeValues),
    "scope?": '"active" | "archived"',
    "sortBy?": type.enumerated(...sortByValues),
    "tag?": "string"
});

const searchBookmarks = withRateLimit(bookmarkListLimiter, async (userId, input: typeof searchInput.infer) => {
    const query = input.query?.trim() ?? "";
    const sortBy = input.sortBy ?? defaultSortBy;
    const cursor = input.cursor ? decodeBookmarkCursor(listSortBy(query, sortBy), input.cursor) : null;

    if (input.cursor && !cursor) return errorResult("Invalid cursor.");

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

    if (!bookmark) return errorResult("Bookmark not found.");

    const body = bookmark.content;

    if (body === null || body.length <= contentCharacterLimit) return textResult(bookmark);

    const notice = `\n\n[Content truncated at ${String(contentCharacterLimit)} characters.]`;
    const truncated = body.slice(textStart, contentCharacterLimit - notice.length);

    return textResult({ ...bookmark, content: `${truncated}${notice}` });
});

const listTagsForTool = withRateLimit(tagListLimiter, async (userId) => textResult(await listTags(userId)));

const listRelatedBookmarks = withRateLimit(bookmarkListLimiter, async (userId, id: string) => {
    const related = await getRelatedBookmarks(id, userId);

    return related ? textResult(related) : errorResult("Bookmark not found.");
});

export { getBookmark, listRelatedBookmarks, listTagsForTool, searchBookmarks, searchInput };
