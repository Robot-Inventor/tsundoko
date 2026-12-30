import { expect, it } from "vitest";
import { preferredLocaleFromAcceptLanguage } from "./acceptLanguage";

it.each([
    ["chooses the highest quality language", "ja;q=0.1,en;q=0.9", "en"],
    ["chooses Japanese when it has the highest quality", "en;q=0.1,ja;q=0.9", "ja"],
    ["handles regional language tags", "ja-JP,ja;q=0.9,en-US;q=0.8", "ja"],
    ["skips unsupported languages", "fr,ja;q=0.9", "ja"],
    ["falls back to English when no supported language is acceptable", "fr,de;q=0.8", "en"],
    ["honors explicit rejection", "ja;q=0,en;q=0.5", "en"],
    ["falls back to English for a wildcard", "*", "en"],
    ["falls back to English for an empty header", "", "en"]
])("%s", (_description, header, expected) => {
    expect(preferredLocaleFromAcceptLanguage(header)).toBe(expected);
});
