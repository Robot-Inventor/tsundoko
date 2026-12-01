// oxlint-disable id-length -- "q" is the search parameter name defined by the URL.
import type { BookmarkScope } from "./bookmark";

// The reader carries the list it was opened from in its URL: swiping follows that list's order
// and closing returns to it. Values other than the recognized ones fall back to the home list.
interface ReaderListContext {
    query: string;
    scope: BookmarkScope;
    tag: string;
}

interface ReaderListSearch {
    q?: string;
    scope?: "archived";
    tag?: string;
}

interface ReaderListPath {
    params?: { tag: string };
    search: ReaderListSearch;
    to: "/archive" | "/" | "/tags/$tag";
}

const parseReaderListSearch = (search: Record<string, unknown>): ReaderListSearch => {
    const query = typeof search["q"] === "string" ? search["q"].trim() : "";
    const tag = typeof search["tag"] === "string" ? search["tag"].trim() : "";
    const parsed: ReaderListSearch = {};

    if (query) {
        parsed.q = query;
    }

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
    scope: search.scope ?? "active",
    tag: search.tag ?? ""
});

// Default values stay out of the URL so a plain home link keeps its short shape.
const serializeReaderListContext = (context: ReaderListContext): ReaderListSearch => {
    const search: ReaderListSearch = {};

    if (context.query) {
        search.q = context.query;
    }

    if (context.scope !== "active") {
        search.scope = context.scope;
    }

    if (context.tag) {
        search.tag = context.tag;
    }

    return search;
};

const readerListPath = (context: ReaderListContext): ReaderListPath => {
    // The scope decides which route the list lives on; the list URL itself only carries the query.
    const search: ReaderListSearch = {};

    if (context.query) {
        search.q = context.query;
    }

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
