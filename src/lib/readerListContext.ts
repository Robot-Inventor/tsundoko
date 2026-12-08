import type { BookmarkScope, ReadingTimeFilter } from "./bookmark";
import { parseListSearch } from "./searchQuery";

// oxlint-disable id-length -- "q" is the search parameter name defined by the URL.

interface ReaderListContext {
    query: string;
    readingTime: ReadingTimeFilter | null;
    scope: BookmarkScope;
    tag: string;
}

interface ReaderListSearch {
    q?: string;
    readingTime?: ReadingTimeFilter;
    scope?: "archived";
    tag?: string;
}

interface ReaderListPath {
    params?: { tag: string };
    search: ReaderListSearch;
    to: "/archive" | "/" | "/tags/$tag";
}

const parseReaderListSearch = (search: Record<string, unknown>): ReaderListSearch => {
    const tag = typeof search["tag"] === "string" ? search["tag"].trim() : "";
    const parsed: ReaderListSearch = parseListSearch(search);

    if (search["scope"] === "archived") {
        parsed.scope = "archived";
    }

    if (tag) {
        parsed.tag = tag;
    }

    return parsed;
};

const toReaderListContext = (search: ReaderListSearch): ReaderListContext => ({
    query: search.q ?? "",
    readingTime: search.readingTime ?? null,
    scope: search.scope ?? "active",
    tag: search.tag ?? ""
});

const listQuery = (context: ReaderListContext): ReaderListSearch => {
    const search: ReaderListSearch = {};

    if (context.query) {
        search.q = context.query;
    }

    if (context.readingTime) {
        search.readingTime = context.readingTime;
    }

    return search;
};

const serializeReaderListContext = (context: ReaderListContext): ReaderListSearch => {
    const search = listQuery(context);

    if (context.scope !== "active") {
        search.scope = context.scope;
    }

    if (context.tag) {
        search.tag = context.tag;
    }

    return search;
};

const readerListPath = (context: ReaderListContext): ReaderListPath => {
    const search = listQuery(context);

    if (context.tag) {
        return {
            params: {
                tag: context.tag
            },
            search,
            to: "/tags/$tag"
        };
    }

    return {
        search,
        to: context.scope === "archived" ? "/archive" : "/"
    };
};

export {
    type ReaderListContext,
    type ReaderListSearch,
    parseReaderListSearch,
    readerListPath,
    serializeReaderListContext,
    toReaderListContext
};
