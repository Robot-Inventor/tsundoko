import { calculateReadingTimeMinutes, readingTimeFromContent } from "./articleContent";
import { expect, it } from "vitest";

const cjkCharsPerMinute = 653;
const latinWordsPerMinute = 238;
const oneMinute = 1;
const twoMinutes = 2;
const threeMinutes = 3;

const japaneseText = (chars: number): string => "あ".repeat(chars);
const englishText = (words: number): string => "word ".repeat(words);

it.each([
    ["Japanese 1m", japaneseText(cjkCharsPerMinute), oneMinute],
    ["Japanese 2m", japaneseText(cjkCharsPerMinute * twoMinutes), twoMinutes],
    ["Japanese rounds up", japaneseText(cjkCharsPerMinute * twoMinutes + oneMinute), threeMinutes],
    ["single Japanese char", japaneseText(oneMinute), oneMinute],
    ["empty content", "", oneMinute],
    ["Latin 1m", englishText(latinWordsPerMinute), oneMinute],
    ["Latin 2m", englishText(latinWordsPerMinute * twoMinutes), twoMinutes],
    ["Latin rounds up", englishText(latinWordsPerMinute * twoMinutes + oneMinute), threeMinutes],
    ["mixed text", japaneseText(cjkCharsPerMinute) + englishText(latinWordsPerMinute), twoMinutes]
] as const)("calculateReadingTimeMinutes %s", (_name, content, expected) => {
    expect(calculateReadingTimeMinutes(content)).toBe(expected);
});

it.each([
    ["missing content", null, null],
    ["content present", japaneseText(cjkCharsPerMinute), oneMinute]
] as const)("readingTimeFromContent %s", (_name, content, expected) => {
    expect(readingTimeFromContent(content)).toBe(expected);
});
