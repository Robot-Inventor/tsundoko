import { httpStatus } from "./http";
import { regex } from "arkregex";
import { type } from "arktype";

interface BookmarkPreview {
    description: string | null;
    faviconUrl: string | null;
    siteName: string;
    thumbnailUrl: string | null;
    title: string;
    url: string;
}

interface SavedBookmark extends BookmarkPreview {
    addedAt: string;
    id: string;
    publishedAt: string | null;
    readingTime: number | null;
    tags: string[];
    thumbnailFit: "top" | "center";
}

interface Bookmark extends Omit<SavedBookmark, "addedAt" | "publishedAt"> {
    addedAt: Date;
    publishedAt: Date | null;
}

interface SavedBookmarkPage {
    bookmarks: SavedBookmark[];
    nextCursor: string | null;
    related: SavedBookmark[];
}

interface BookmarkPage {
    bookmarks: Bookmark[];
    nextCursor: string | null;
    related: Bookmark[];
}

const bookmarkPageSize = 30;
const maxBookmarkPageSize = 100;

const maxBookmarkTitleLength = 512;
const maxSearchQueryLength = 512;

type BookmarkScope = "active" | "archived";

const readingTimeValues = ["long", "medium", "short"] as const;

type ReadingTimeFilter = (typeof readingTimeValues)[number];

const readingTimeShortMax = 5;
const readingTimeMediumMax = 15;

const readingTimeRange = (minutes: number | null): ReadingTimeFilter => {
    if (minutes === null || minutes < readingTimeShortMax) return "short";

    return minutes < readingTimeMediumMax ? "medium" : "long";
};

interface BookmarkListFilter {
    query: string;
    readingTime?: ReadingTimeFilter | null;
    scope: BookmarkScope;
    tag?: string;
}

const sortByValues = [
    "newest",
    "oldest",
    "publishedNewest",
    "publishedOldest",
    "readingTimeShortest",
    "readingTimeLongest",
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

const maxBookmarkUrlLength = 2000;
const maxImageUrlLength = 4096;

const parsedUrl = type("string.url.parse");

const httpUrl = (maxLength: number): typeof parsedUrl =>
    type("string.trim")
        .to(type("string").atMostLength(maxLength))
        .to(parsedUrl)
        .narrow((url) => {
            const isHttp = url.protocol === "http:" || url.protocol === "https:";

            return isHttp && !url.username && !url.password && url.href.length <= maxLength;
        });

const bookmarkUrl = httpUrl(maxBookmarkUrlLength);
const imageUrl = httpUrl(maxImageUrlLength);

const parseUrl = (schema: typeof bookmarkUrl, input: string): URL | null => {
    const parsed = schema(input);

    return parsed instanceof type.errors ? null : parsed;
};

const parseBookmarkUrl = (input: string): URL | null => parseUrl(bookmarkUrl, input);
const parseImageUrl = (input: string): URL | null => parseUrl(imageUrl, input);

const xPostHostnames = new Set(["mobile.twitter.com", "mobile.x.com", "twitter.com", "x.com"]);

const xPostPathPattern = regex("/status/(?<tweetId>\\d+)(?:/|$)", "u");
const xArticlePathPattern = regex("^/[\\w]+/article/\\d+/?$", "u");

const videoIdPattern = regex("^[\\w-]{11}$", "u");
const youtubeVideoPathPattern = regex("^/(?:(?:shorts|live|embed)/)?(?<videoId>[\\w-]{11})(?:/|$)", "u");

type ReaderEmbed =
    | {
          kind: "xPost";
          tweetId: string;
      }
    | {
          kind: "youtube";
          videoId: string;
      };

const xPostId = (url: URL): string | null => {
    if (!xPostHostnames.has(url.hostname)) {
        return null;
    }

    return xPostPathPattern.exec(url.pathname)?.groups.tweetId ?? null;
};

const youtubeVideoId = (url: URL): string | null => {
    const isYouTubeHost =
        url.hostname === "youtu.be" || url.hostname === "youtube.com" || url.hostname.endsWith(".youtube.com");

    if (!isYouTubeHost) {
        return null;
    }

    const fromQuery = url.searchParams.get("v");

    if (fromQuery !== null && videoIdPattern.test(fromQuery)) {
        return fromQuery;
    }

    return youtubeVideoPathPattern.exec(url.pathname)?.groups.videoId ?? null;
};

const embedFromUrl = (url: string): ReaderEmbed | null => {
    const parsed = URL.parse(url);
    if (parsed === null) {
        return null;
    }

    const tweetId = xPostId(parsed);
    if (tweetId !== null) {
        return {
            kind: "xPost",
            tweetId
        };
    }

    const videoId = youtubeVideoId(parsed);
    if (videoId !== null) {
        return {
            kind: "youtube",
            videoId
        };
    }

    return null;
};

const isXPostUrl = (url: string): boolean => embedFromUrl(url)?.kind === "xPost";
const isXArticleUrl = (url: URL): boolean => xPostHostnames.has(url.hostname) && xArticlePathPattern.test(url.pathname);

export {
    type Bookmark,
    type BookmarkListFilter,
    type BookmarkPage,
    bookmarkPageSize,
    type BookmarkPreview,
    type BookmarkScope,
    bookmarkUrl,
    compareBySortBy,
    defaultSortBy,
    embedFromUrl,
    httpStatus,
    insertBySortBy,
    isXArticleUrl,
    isXPostUrl,
    listSortBy,
    maxBookmarkPageSize,
    maxBookmarkTitleLength,
    maxBookmarkUrlLength,
    maxImageUrlLength,
    maxSearchQueryLength,
    parseBookmarkUrl,
    parseImageUrl,
    parseSortBy,
    type ReadingTimeFilter,
    readingTimeMediumMax,
    readingTimeRange,
    readingTimeShortMax,
    readingTimeValues,
    type SavedBookmark,
    type SavedBookmarkPage,
    type SortBy,
    sortByValues,
    xPostHostnames
};
