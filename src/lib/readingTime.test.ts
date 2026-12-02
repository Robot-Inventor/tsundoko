import { calculateReadingTimeMinutes, readingTimeFromContent } from "./readingTime";
import { describe, expect, it } from "vitest";

const cjkCharsPerMinute = 653;
const latinWordsPerMinute = 238;
const oneMinute = 1;
const twoMinutes = 2;
const threeMinutes = 3;

const japaneseText = (chars: number): string => "あ".repeat(chars);
const englishText = (words: number): string => "word ".repeat(words);

describe("calculateReadingTimeMinutes", () => {
    it("rounds Japanese text up to whole minutes at 653 characters per minute", () => {
        expect(calculateReadingTimeMinutes(japaneseText(cjkCharsPerMinute))).toBe(oneMinute);
        expect(calculateReadingTimeMinutes(japaneseText(cjkCharsPerMinute * twoMinutes))).toBe(twoMinutes);
        expect(calculateReadingTimeMinutes(japaneseText(cjkCharsPerMinute * twoMinutes + oneMinute))).toBe(
            threeMinutes
        );

        expect(calculateReadingTimeMinutes(japaneseText(oneMinute))).toBe(oneMinute);

        expect(calculateReadingTimeMinutes("")).toBe(oneMinute);
    });

    it("rounds Latin text up to whole minutes at 238 words per minute", () => {
        expect(calculateReadingTimeMinutes(englishText(latinWordsPerMinute))).toBe(oneMinute);
        expect(calculateReadingTimeMinutes(englishText(latinWordsPerMinute * twoMinutes))).toBe(twoMinutes);
        expect(calculateReadingTimeMinutes(englishText(latinWordsPerMinute * twoMinutes + oneMinute))).toBe(
            threeMinutes
        );
    });

    it("adds the CJK and Latin reading times for mixed text", () => {
        expect(calculateReadingTimeMinutes(japaneseText(cjkCharsPerMinute) + englishText(latinWordsPerMinute))).toBe(
            twoMinutes
        );
    });

    it("counts a token that mixes CJK and Latin characters once per part, not twice", () => {
        // 「testです」= 4 latin letters + 2 CJK characters; both parts together stay under one minute.
        expect(calculateReadingTimeMinutes("testです")).toBe(oneMinute);
    });
});

describe("readingTimeFromContent", () => {
    it("returns null when the content is missing", () => {
        expect(readingTimeFromContent(null)).toBeNull();
    });

    it("calculates the reading time from the content", () => {
        expect(readingTimeFromContent(japaneseText(cjkCharsPerMinute))).toBe(oneMinute);
    });
});
