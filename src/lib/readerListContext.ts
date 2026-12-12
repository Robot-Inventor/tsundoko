import { type ListSearch, parseListSearch } from "./searchQuery";
import type { BookmarkListKeyFilter } from "./queryKeys";

// oxlint-disable id-length -- "q" is the search parameter name defined by the URL.

type ReaderListContext = Omit<BookmarkListKeyFilter, "sortBy">;

interface ReaderListSearch extends ListSearch {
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

    return {
        ...parseListSearch(search),
        ...(search["scope"] === "archived" && {
            scope: "archived"
        }),
        ...(tag && {
            tag
        })
    };
};

const toReaderListContext = (search: ReaderListSearch): ReaderListContext => ({
    query: search.q ?? "",
    readingTime: search.readingTime ?? null,
    scope: search.scope ?? "active",
    tag: search.tag ?? ""
});

const listQuery = ({ query, readingTime }: ReaderListContext): ListSearch => ({
    ...(query && {
        q: query
    }),
    ...(readingTime && {
        readingTime
    })
});

const serializeReaderListContext = (context: ReaderListContext): ReaderListSearch => ({
    ...listQuery(context),
    ...(context.scope === "archived" && {
        scope: context.scope
    }),
    ...(context.tag && {
        tag: context.tag
    })
});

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
