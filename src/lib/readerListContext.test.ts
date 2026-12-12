// oxlint-disable id-length -- "q" is the search parameter name defined by the URL.

import { describe, expect, it } from "vitest";
import {
    parseReaderListSearch,
    readerListPath,
    serializeReaderListContext,
    toReaderListContext
} from "./readerListContext";

const home = {
    query: "",
    readingTime: null,
    scope: "active",
    tag: ""
} as const;

describe("reader list context", () => {
    it("keeps filters and trims the search term", () => {
        const filters = {
            readingTime: "short",
            scope: "archived",
            tag: "aws"
        } as const;

        expect(parseReaderListSearch({ ...filters, q: " news " })).toEqual({ ...filters, q: "news" });
        expect(serializeReaderListContext({ ...filters, query: "news" })).toEqual({ ...filters, q: "news" });
    });

    it("drops invalid and empty parameters and omits home defaults", () => {
        expect(
            parseReaderListSearch({
                q: 42,
                readingTime: "tiny",
                scope: "home",
                tag: true
            })
        ).toEqual({});

        expect(parseReaderListSearch({ q: "   ", tag: "" })).toEqual({});
        expect(toReaderListContext({})).toEqual(home);
        expect(serializeReaderListContext(home)).toEqual({});
    });

    it("returns to the original list with its search and reading time filters", () => {
        expect(readerListPath({ ...home, query: "news", tag: "aws" })).toEqual({
            params: {
                tag: "aws"
            },
            search: {
                q: "news"
            },
            to: "/tags/$tag"
        });

        expect(readerListPath({ ...home, readingTime: "long" })).toEqual({
            search: {
                readingTime: "long"
            },
            to: "/"
        });

        expect(readerListPath({ ...home, scope: "archived" })).toEqual({ search: {}, to: "/archive" });
    });
});
