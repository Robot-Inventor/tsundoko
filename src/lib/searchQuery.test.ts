// oxlint-disable id-length -- "q" is the search parameter name defined by the URL.

import { expect, it } from "vitest";
import { parseSearchQuery } from "./search";

const nonStringQuery = 42;

it.each([
    ["treats a whitespace-only term as no search", "   "],
    ["ignores a non-string term", nonStringQuery],
    ["ignores a repeated term", ["one", "two"]]
] as const)("%s", (_name, value) => {
    expect(parseSearchQuery({ q: value })).toEqual({});
});

it("trims a search term from the URL", () => {
    expect(parseSearchQuery({ q: "  bookmarks  " })).toEqual({ q: "bookmarks" });
});

it("treats a missing term as no search", () => {
    expect(parseSearchQuery({})).toEqual({});
});
