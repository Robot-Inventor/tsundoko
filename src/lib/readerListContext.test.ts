// oxlint-disable id-length -- "q" is the search parameter name defined by the URL.

import { describe, expect, it } from "vitest";
import {
    parseReaderListSearch,
    readerListPath,
    serializeReaderListContext,
    toReaderListContext
} from "./readerListContext";

describe("parseReaderListSearch", () => {
    it("keeps the list context from the URL parameters", () => {
        expect(
            parseReaderListSearch({
                q: " news ",
                readingTime: "short",
                scope: "archived",
                tag: "aws"
            })
        ).toEqual({
            q: "news",
            readingTime: "short",
            scope: "archived",
            tag: "aws"
        });
    });

    it("falls back to the home list for unknown values", () => {
        expect(
            parseReaderListSearch({
                q: 42,
                readingTime: "tiny",
                scope: "home",
                tag: true
            })
        ).toEqual({});
    });

    it("drops empty values instead of carrying them in the URL", () => {
        expect(
            parseReaderListSearch({
                q: "   ",
                tag: ""
            })
        ).toEqual({});
    });
});

describe("toReaderListContext", () => {
    it("fills the home list defaults for missing parameters", () => {
        expect(toReaderListContext({})).toEqual({
            query: "",
            readingTime: null,
            scope: "active",
            tag: ""
        });
    });
});

describe("serializeReaderListContext", () => {
    it("omits the defaults so plain home links stay short", () => {
        expect(
            serializeReaderListContext({
                query: "",
                readingTime: null,
                scope: "active",
                tag: ""
            })
        ).toEqual({});
    });

    it("keeps the values that differ from the defaults", () => {
        expect(
            serializeReaderListContext({
                query: "news",
                readingTime: "medium",
                scope: "archived",
                tag: "aws"
            })
        ).toEqual({
            q: "news",
            readingTime: "medium",
            scope: "archived",
            tag: "aws"
        });
    });
});

describe("readerListPath", () => {
    it("returns to the tag page a tagged article was opened from", () => {
        expect(
            readerListPath({
                query: "news",
                readingTime: null,
                scope: "active",
                tag: "aws"
            })
        ).toEqual({
            params: {
                tag: "aws"
            },
            search: {
                q: "news"
            },
            to: "/tags/$tag"
        });
    });

    it("carries the reading time filter back to the list page", () => {
        expect(
            readerListPath({
                query: "",
                readingTime: "long",
                scope: "active",
                tag: ""
            })
        ).toEqual({
            search: {
                readingTime: "long"
            },
            to: "/"
        });
    });

    it("returns to the archive for an archived article", () => {
        expect(
            readerListPath({
                query: "",
                readingTime: null,
                scope: "archived",
                tag: ""
            })
        ).toEqual({
            search: {},
            to: "/archive"
        });
    });
});
