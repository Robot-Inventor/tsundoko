import { describe, expect, it } from "vitest";
import { parseTheme } from "./manifest";

describe("parseTheme", () => {
    it.each([
        ["uses the client hint", (): string => parseTheme({ hint: "dark" }), "dark"],
        ["prefers the client hint", (): string => parseTheme({ cookie: "dark", hint: "light" }), "light"],
        ["accepts a quoted hint", (): string => parseTheme({ hint: '"dark"' }), "dark"],
        ["falls back to the dark cookie", (): string => parseTheme({ cookie: "dark" }), "dark"],
        ["falls back to the light cookie", (): string => parseTheme({ cookie: "light" }), "light"],
        ["defaults to light without hints", (): string => parseTheme({}), "light"],
        ["defaults to light for unknown values", (): string => parseTheme({ cookie: "sepia", hint: "sepia" }), "light"]
    ])("%s", (_description, run, expected) => {
        expect(run()).toBe(expected);
    });
});
