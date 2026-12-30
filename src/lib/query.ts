import { millisecondsPerSecond, secondsPerMinute } from "./http";
import { readingTimeValues, sortByValues } from "./bookmark";
import type { QueryKey } from "@tanstack/react-query";
import { type } from "arktype";

const minutesPerHour = 60;
const hoursPerDay = 24;

const staleMinutes = 30;

const staleTimeMs = staleMinutes * secondsPerMinute * millisecondsPerSecond;

const longCacheTimeMs = hoursPerDay * minutesPerHour * secondsPerMinute * millisecondsPerSecond;

const listFilterSchema = type({
    query: "string",
    readingTime: type.enumerated(...readingTimeValues).or("null"),
    scope: "'active' | 'archived'",
    sortBy: type.enumerated(...sortByValues),
    tag: "string"
});

type BookmarkListKeyFilter = typeof listFilterSchema.infer;

const lastKeyPart = -1;

const queryKeys = {
    account: ["account"] as const,
    auth: ["auth"] as const,
    bookmarkContent: (id: string) => [...queryKeys.bookmarkContents, id] as const,
    bookmarkContents: ["bookmarks", "content"] as const,
    bookmarkList: (filter: BookmarkListKeyFilter) => [...queryKeys.bookmarkLists, filter] as const,
    bookmarkLists: ["bookmarks", "list"] as const,
    passkeys: ["passkeys"] as const,
    relatedBookmarkList: (id: string) => ["bookmarks", "related", id] as const,
    session: ["session"] as const,
    sessions: ["sessions"] as const,
    tagRules: (id: string) => ["tags", "rules", id] as const,
    tags: ["tags"] as const,
    tokens: ["tokens"] as const
} as const;

const parseBookmarkListFilter = (key: QueryKey): BookmarkListKeyFilter | null => {
    const parsed = listFilterSchema(key.at(lastKeyPart));

    return parsed instanceof type.errors ? null : parsed;
};

const idParam = (id: string): { param: { id: string } } => ({
    param: {
        id
    }
});

export { type BookmarkListKeyFilter, idParam, longCacheTimeMs, parseBookmarkListFilter, queryKeys, staleTimeMs };
