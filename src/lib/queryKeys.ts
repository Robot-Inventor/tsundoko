import type { QueryKey } from "@tanstack/react-query";
import { readingTimeValues } from "./bookmark";
import { sortByValues } from "./bookmarkSort";
import { type } from "arktype";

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
    sessions: ["sessions"] as const,
    tagRules: (id: string) => ["tags", "rules", id] as const,
    tags: ["tags"] as const,
    tokens: ["tokens"] as const
} as const;

const parseBookmarkListFilter = (key: QueryKey): BookmarkListKeyFilter | null => {
    const parsed = listFilterSchema(key.at(lastKeyPart));

    return parsed instanceof type.errors ? null : parsed;
};

export { type BookmarkListKeyFilter, parseBookmarkListFilter, queryKeys };
