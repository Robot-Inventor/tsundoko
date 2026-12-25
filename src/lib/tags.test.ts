import { expect, it } from "vitest";
import { maxTagLength, maxTagsPerBookmark, normalizeTagNames } from "./tags";

const firstIndex = 0;
const pastLimit = 1;
const letters = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k"] as const;

it("trims names and keeps the first spelling of a case-insensitive duplicate", () => {
    expect(normalizeTagNames(["  Work  ", "work", " Review "])).toEqual(["Work", "Review"]);
});

it("accepts a name at the length limit and the maximum number of tags", () => {
    const names = ["x".repeat(maxTagLength), ...letters.slice(firstIndex, maxTagsPerBookmark - pastLimit)] as const;

    expect(normalizeTagNames(names)).toHaveLength(maxTagsPerBookmark);
});

it.each([
    ["returns null for an empty name", ["Work", "   "]],
    ["returns null for a name over the length limit", ["x".repeat(maxTagLength + pastLimit)]],
    ["returns null for more tags than the maximum", [...letters]]
] as const)("%s", (_name, names) => {
    expect(normalizeTagNames(names)).toBeNull();
});

it("accepts extra raw entries when duplicates leave the maximum unique tags", () => {
    const uniqueNames = letters.slice(firstIndex, maxTagsPerBookmark);

    expect(normalizeTagNames([...uniqueNames, "a"])).toEqual([...uniqueNames]);
});
