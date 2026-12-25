import { expect, it } from "vitest";
import { insertBySortBy, parseSortBy } from "./bookmark";
import { bookmark } from "./bookmarkFixture";

const sortValues =
    "oldest publishedNewest publishedOldest titleAsc titleDesc readingTimeLongest readingTimeShortest".split(" ");

const withPatch = <T extends object>(base: T, patch: Partial<T>): T => ({ ...base, ...patch });

const zebra = bookmark("zebra");
const alpha = bookmark("alpha", "2024-02-01");
const middle = bookmark("middle", "2024-03-01");
const beta = bookmark("beta", "2024-04-01");

it.each(sortValues)("parseSortBy keeps %s", (value) => {
    expect(parseSortBy(value)).toBe(value);
});

it("parseSortBy defaults to newest for missing or unknown values", () => {
    expect(parseSortBy()).toBe("newest");
    expect(parseSortBy(["oldest"])).toBe("newest");
    expect(parseSortBy("random")).toBe("newest");
});

it("insertBySortBy orders by date added or title", () => {
    expect(insertBySortBy([middle, alpha, zebra], beta, "newest")).toEqual([beta, middle, alpha, zebra]);
    expect(insertBySortBy([zebra, alpha, middle], beta, "oldest")).toEqual([zebra, alpha, middle, beta]);
    expect(insertBySortBy([alpha, middle, zebra], beta, "titleAsc")).toEqual([alpha, beta, middle, zebra]);
    expect(insertBySortBy([zebra, middle, alpha], beta, "titleDesc")).toEqual([zebra, middle, beta, alpha]);
});

it("insertBySortBy treats missing publication dates as oldest and breaks ties by newest addition", () => {
    const older = withPatch(zebra, { publishedAt: new Date("2020-01-01") });
    const newer = withPatch(alpha, { publishedAt: new Date("2023-01-01") });
    const latest = withPatch(beta, { publishedAt: new Date("2024-01-01") });
    const sameDate = withPatch(middle, { publishedAt: newer.publishedAt });

    expect(insertBySortBy([newer, older, middle], latest, "publishedNewest")).toEqual([latest, newer, older, middle]);
    expect(insertBySortBy([older, newer], middle, "publishedOldest")).toEqual([middle, older, newer]);
    expect(insertBySortBy([newer], sameDate, "publishedNewest")).toEqual([sameDate, newer]);
});

it("insertBySortBy keeps missing reading times last in either direction", () => {
    const quick = withPatch(zebra, { readingTime: 2 });
    const long = withPatch(alpha, { readingTime: 20 });
    const medium = withPatch(beta, { readingTime: 5 });

    const shortest = insertBySortBy([quick, long, middle], medium, "readingTimeShortest");
    const longest = insertBySortBy([long, quick, middle], medium, "readingTimeLongest");

    expect(shortest).toEqual([quick, medium, long, middle]);
    expect(longest).toEqual([long, medium, quick, middle]);
    expect(insertBySortBy([quick, long], middle, "readingTimeShortest")).toEqual([quick, long, middle]);
    expect(insertBySortBy([long, quick], middle, "readingTimeLongest")).toEqual([long, quick, middle]);
    expect(insertBySortBy([middle], quick, "readingTimeShortest")).toEqual([quick, middle]);
});
