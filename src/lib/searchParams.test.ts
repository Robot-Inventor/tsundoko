import { describe, expect, it } from "vitest";
import { parseSearch, stringifySearch } from "./searchParams";

describe("parseSearch", () => {
    it("keeps query values as strings instead of coercing numbers and booleans", () => {
        expect(parseSearch("?confirm=1&page=123&flag=true&url=https://example.com/a")).toEqual({
            confirm: "1",
            flag: "true",
            page: "123",
            url: "https://example.com/a"
        });
    });

    it("keeps the first value of a duplicated key like the server gate does", () => {
        expect(parseSearch("?confirm=0&confirm=1")).toEqual({ confirm: "0" });
    });

    it("reads an empty search as no parameters", () => {
        expect(parseSearch("")).toEqual({});
    });
});

describe("stringifySearch", () => {
    it("round-trips values without JSON quoting or coercion", () => {
        const search = {
            page: "123",
            text: "a & b"
        } as const;

        expect(parseSearch(stringifySearch(search))).toEqual(search);
    });

    it("omits absent values and returns an empty string for no parameters", () => {
        const navigateWithOptionalTag = (initialTag?: string): string => stringifySearch({ tags: initialTag });

        expect(navigateWithOptionalTag()).toBe("");
        expect(stringifySearch({})).toBe("");
    });
});
