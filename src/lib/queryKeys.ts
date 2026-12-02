import type { QueryKey } from "@tanstack/react-query";
import { sortByValues } from "./bookmarkSort";
import { type } from "arktype";

// Optimistic cache updates read the key leaf back, so validate it before use.
const listFilterSchema = type({
    query: "string",
    readingTime: "'long' | 'medium' | 'short' | null",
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
    bookmarkList: (filter: BookmarkListKeyFilter) =>
        [
            ...queryKeys.bookmarkLists,
            {
                query: filter.query,
                readingTime: filter.readingTime,
                scope: filter.scope,
                sortBy: filter.sortBy,
                tag: filter.tag
            }
        ] as const,
    bookmarkLists: ["bookmarks", "list"] as const,
    passkeys: ["passkeys"] as const,
    relatedBookmarkList: (id: string) => ["bookmarks", "related", id] as const,
    tagRules: (id: string) => ["tags", "rules", id] as const,
    tags: ["tags"] as const,
    tokens: ["tokens"] as const
} as const;

const parseBookmarkListFilter = (key: QueryKey): BookmarkListKeyFilter | null => {
    const parsed = listFilterSchema(key.at(lastKeyPart));

    if (parsed instanceof type.errors) {
        return null;
    }

    const { query, readingTime, scope, sortBy, tag } = parsed;

    return {
        query,
        readingTime,
        scope,
        sortBy,
        tag
    };
};

export { type BookmarkListKeyFilter, parseBookmarkListFilter, queryKeys };
