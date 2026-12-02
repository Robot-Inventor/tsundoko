import type { Bookmark } from "./bookmark";

const sortByValues = [
    "newest",
    "oldest",
    "publishedNewest",
    "publishedOldest",
    "readingTimeLongest",
    "readingTimeShortest",
    "titleAsc",
    "titleDesc"
] as const;

type SortBy = (typeof sortByValues)[number];

const defaultSortBy: SortBy = "newest";
const noMatch = -1;
const sortsBefore = -1;
const sortsAfter = 1;

const parseSortBy = (value?: unknown): SortBy => sortByValues.find((candidate) => candidate === value) ?? defaultSortBy;

const byAddedDesc = (left: Bookmark, right: Bookmark): number =>
    right.addedAt.getTime() - left.addedAt.getTime() || right.id.localeCompare(left.id);

const compareTitle = (left: Bookmark, right: Bookmark, descending: boolean): number => {
    const titleOrder = descending
        ? right.title.localeCompare(left.title, "ja")
        : left.title.localeCompare(right.title, "ja");

    return titleOrder || left.addedAt.getTime() - right.addedAt.getTime() || right.id.localeCompare(left.id);
};

const comparePublished = (left: Bookmark, right: Bookmark, newestFirst: boolean): number => {
    const leftTime = left.publishedAt?.getTime() ?? null;
    const rightTime = right.publishedAt?.getTime() ?? null;

    if (leftTime === null || rightTime === null) {
        if (leftTime === rightTime) {
            return byAddedDesc(left, right);
        }

        return newestFirst === (leftTime === null) ? sortsAfter : sortsBefore;
    }

    const difference = newestFirst ? rightTime - leftTime : leftTime - rightTime;

    return difference || byAddedDesc(left, right);
};

const compareReadingTime = (left: Bookmark, right: Bookmark, longestFirst: boolean): number => {
    const leftMinutes = left.readingTime;
    const rightMinutes = right.readingTime;

    // 読了時間が未計算のアイテムは、昇順・降順どちらでも常に末尾に置く。
    if (leftMinutes === null || rightMinutes === null) {
        if (leftMinutes === rightMinutes) {
            return byAddedDesc(left, right);
        }

        return leftMinutes === null ? sortsAfter : sortsBefore;
    }

    const difference = longestFirst ? rightMinutes - leftMinutes : leftMinutes - rightMinutes;

    return difference || byAddedDesc(left, right);
};

const compareBySortBy = (left: Bookmark, right: Bookmark, sortBy: SortBy): number => {
    switch (sortBy) {
        case "oldest":
            return byAddedDesc(right, left);
        case "publishedNewest":
            return comparePublished(left, right, true);
        case "publishedOldest":
            return comparePublished(left, right, false);
        case "readingTimeLongest":
            return compareReadingTime(left, right, true);
        case "readingTimeShortest":
            return compareReadingTime(left, right, false);
        case "titleAsc":
            return compareTitle(left, right, false);
        case "titleDesc":
            return compareTitle(left, right, true);
        case "newest":
        default:
            return byAddedDesc(left, right);
    }
};

const listSortBy = (query: string, sortBy: SortBy): SortBy => (query ? defaultSortBy : sortBy);

const insertBySortBy = (bookmarks: Bookmark[], bookmark: Bookmark, sortBy: SortBy): Bookmark[] => {
    // oxlint-disable-next-line no-magic-numbers
    const index = bookmarks.findIndex((existing) => compareBySortBy(bookmark, existing, sortBy) < 0);
    const next = [...bookmarks];

    // oxlint-disable-next-line no-magic-numbers
    next.splice(index === noMatch ? next.length : index, 0, bookmark);

    return next;
};

export { compareBySortBy, defaultSortBy, insertBySortBy, listSortBy, parseSortBy, type SortBy, sortByValues };
