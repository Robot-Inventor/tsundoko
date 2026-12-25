import { expect, it } from "vitest";
import { parseSearch, stringifySearch } from "./search";

it("parseSearch keeps query values as strings instead of coercing numbers and booleans", () => {
    expect(parseSearch("?confirm=1&page=123&flag=true&url=https://example.com/a")).toEqual({
        confirm: "1",
        flag: "true",
        page: "123",
        url: "https://example.com/a"
    });
});

it("parseSearch keeps the first value of a duplicated key like the server gate does", () => {
    expect(parseSearch("?confirm=0&confirm=1")).toEqual({ confirm: "0" });
});

it("parseSearch reads an empty search as no parameters", () => {
    expect(parseSearch("")).toEqual({});
});

it("stringifySearch round-trips values without JSON quoting or coercion", () => {
    expect(parseSearch(stringifySearch({ page: "123", text: "a & b" }))).toEqual({ page: "123", text: "a & b" });
});

it("stringifySearch omits absent values and returns an empty string for no parameters", () => {
    const navigateWithOptionalTag = (initialTag?: string): string => stringifySearch({ tags: initialTag });

    expect(navigateWithOptionalTag()).toBe("");
    expect(stringifySearch({})).toBe("");
});
