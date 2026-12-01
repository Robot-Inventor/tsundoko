import { type SortBy, sortByValues } from "./bookmarkSort";
import type { BookmarkScope } from "./bookmark";
import type { QueryKey } from "@tanstack/react-query";
import { type } from "arktype";

interface BookmarkListKeyFilter {
    query: string;
    scope: BookmarkScope;
    sortBy: SortBy;
    tag: string;
}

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
                scope: filter.scope,
                sortBy: filter.sortBy,
                tag: filter.tag
            }
        ] as const,
    bookmarkLists: ["bookmarks", "list"] as const,
    passkeys: ["passkeys"] as const,
    relatedBookmarkList: (id: string) => ["bookmarks", "related", id] as const,
    tags: ["tags"] as const,
    tokens: ["tokens"] as const
} as const;

// Cached list keys are read back as generic QueryKeys during optimistic writes, so validate the
// leaf before using it to place an inserted bookmark in sorted order.
const listFilterSchema = type({
    query: "string",
    scope: "string",
    sortBy: "string",
    tag: "string"
});

const parseBookmarkListFilter = (key: QueryKey): BookmarkListKeyFilter | null => {
    const parsed = listFilterSchema(key.at(lastKeyPart));

    if (parsed instanceof type.errors) {
        return null;
    }

    if (parsed.scope !== "active" && parsed.scope !== "archived") {
        return null;
    }

    const sortBy = sortByValues.find((candidate) => candidate === parsed.sortBy);

    if (!sortBy) {
        return null;
    }

    return {
        query: parsed.query,
        scope: parsed.scope,
        sortBy,
        tag: parsed.tag
    };
};

export { type BookmarkListKeyFilter, parseBookmarkListFilter, queryKeys };
