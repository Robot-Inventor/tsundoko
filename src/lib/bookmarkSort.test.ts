import { describe, expect, it } from "vitest";
import { insertBySortBy, parseSortBy } from "./bookmarkSort";
import { bookmark } from "./bookmarkFixture";

describe("parseSortBy", () => {
    it.each([
        "oldest",
        "publishedNewest",
        "publishedOldest",
        "titleAsc",
        "titleDesc",
        "readingTimeLongest",
        "readingTimeShortest"
    ])("keeps %s", (value) => {
        expect(parseSortBy(value)).toBe(value);
    });

    it("defaults to newest for missing or unknown values", () => {
        expect(parseSortBy()).toBe("newest");
        expect(parseSortBy(["oldest"])).toBe("newest");
        expect(parseSortBy("random")).toBe("newest");
    });
});

describe("insertBySortBy", () => {
    const zebra = bookmark("zebra");
    const alpha = bookmark("alpha", "2024-02-01");
    const middle = bookmark("middle", "2024-03-01");
    const beta = bookmark("beta", "2024-04-01");

    it("orders by date added or title", () => {
        expect(insertBySortBy([middle, alpha, zebra], beta, "newest")).toEqual([beta, middle, alpha, zebra]);
        expect(insertBySortBy([zebra, alpha, middle], beta, "oldest")).toEqual([zebra, alpha, middle, beta]);
        expect(insertBySortBy([alpha, middle, zebra], beta, "titleAsc")).toEqual([alpha, beta, middle, zebra]);
        expect(insertBySortBy([zebra, middle, alpha], beta, "titleDesc")).toEqual([zebra, middle, beta, alpha]);
    });

    it("treats missing publication dates as oldest and breaks ties by newest addition", () => {
        const older = {
            ...zebra,
            publishedAt: new Date("2020-01-01")
        } as const;

        const newer = {
            ...alpha,
            publishedAt: new Date("2023-01-01")
        } as const;

        const latest = {
            ...beta,
            publishedAt: new Date("2024-01-01")
        } as const;

        const sameDate = {
            ...middle,
            publishedAt: newer.publishedAt
        } as const;

        const result = insertBySortBy([newer, older, middle], latest, "publishedNewest");

        expect(result).toEqual([latest, newer, older, middle]);
        expect(insertBySortBy([older, newer], middle, "publishedOldest")).toEqual([middle, older, newer]);
        expect(insertBySortBy([newer], sameDate, "publishedNewest")).toEqual([sameDate, newer]);
    });

    it("keeps missing reading times last in either direction", () => {
        const quick = {
            ...zebra,
            readingTime: 2
        } as const;

        const long = {
            ...alpha,
            readingTime: 20
        } as const;

        const medium = {
            ...beta,
            readingTime: 5
        } as const;

        const untimed = middle;

        const shortest = insertBySortBy([quick, long, untimed], medium, "readingTimeShortest");
        const longest = insertBySortBy([long, quick, untimed], medium, "readingTimeLongest");

        expect(shortest).toEqual([quick, medium, long, untimed]);
        expect(longest).toEqual([long, medium, quick, untimed]);
        expect(insertBySortBy([quick, long], untimed, "readingTimeShortest")).toEqual([quick, long, untimed]);
        expect(insertBySortBy([long, quick], untimed, "readingTimeLongest")).toEqual([long, quick, untimed]);
        expect(insertBySortBy([untimed], quick, "readingTimeShortest")).toEqual([quick, untimed]);
    });
});
