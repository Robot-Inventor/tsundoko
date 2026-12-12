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
const noRemovals = 0;
const noDifference = 0;

const parseSortBy = (value?: unknown): SortBy => sortByValues.find((candidate) => candidate === value) ?? defaultSortBy;

const byAddedDesc = (left: Bookmark, right: Bookmark): number =>
    right.addedAt.getTime() - left.addedAt.getTime() || right.id.localeCompare(left.id);

const compareTitle = (left: Bookmark, right: Bookmark, descending: boolean): number => {
    const titleOrder = descending
        ? right.title.localeCompare(left.title, "ja")
        : left.title.localeCompare(right.title, "ja");

    return titleOrder || left.addedAt.getTime() - right.addedAt.getTime() || right.id.localeCompare(left.id);
};

const publicationTime = (bookmark: Bookmark): number => bookmark.publishedAt?.getTime() ?? -Infinity;

const compareBySortBy = (left: Bookmark, right: Bookmark, sortBy: SortBy): number => {
    switch (sortBy) {
        case "oldest":
            return byAddedDesc(right, left);
        case "publishedNewest":
            return publicationTime(right) - publicationTime(left) || byAddedDesc(left, right);
        case "publishedOldest":
            return publicationTime(left) - publicationTime(right) || byAddedDesc(left, right);
        case "readingTimeLongest":
            return (right.readingTime ?? -Infinity) - (left.readingTime ?? -Infinity) || byAddedDesc(left, right);
        case "readingTimeShortest":
            return (left.readingTime ?? Infinity) - (right.readingTime ?? Infinity) || byAddedDesc(left, right);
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
    const index = bookmarks.findIndex((existing) => compareBySortBy(bookmark, existing, sortBy) < noDifference);

    return bookmarks.toSpliced(index === noMatch ? bookmarks.length : index, noRemovals, bookmark);
};

export { compareBySortBy, defaultSortBy, insertBySortBy, listSortBy, parseSortBy, type SortBy, sortByValues };
