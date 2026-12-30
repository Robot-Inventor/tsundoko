import { type ReadingTimeFilter, readingTimeValues } from "./bookmark";
import type { TFunction } from "i18next";

// URLSearchParams string semantics, shared with the server-side share gate. TanStack Router's
// default parser coerces "1" to 1 and duplicate keys to arrays, so the client never matched
// the server's `confirm === "1"` check and could auto-add shares without confirmation.
const parseSearch = (search: string): Record<string, string> => {
    const query: Record<string, string> = {};

    for (const [key, value] of new URLSearchParams(search)) {
        if (!Object.hasOwn(query, key)) {
            query[key] = value;
        }
    }

    return query;
};

const stringifySearch = (search: Record<string, string | undefined>): string => {
    const params = new URLSearchParams();

    for (const [key, value] of Object.entries(search)) {
        if (typeof value === "string") {
            params.set(key, value);
        }
    }

    const encoded = params.toString();

    return encoded ? `?${encoded}` : "";
};

// oxlint-disable id-length -- "q" is the search parameter name defined by the URL.

const toReadingTimeFilter = (value: unknown): ReadingTimeFilter | null =>
    readingTimeValues.find((candidate) => candidate === value) ?? null;

const parseSearchQuery = (search: Record<string, unknown>): { q?: string } => {
    const raw = search["q"];
    const trimmed = typeof raw === "string" ? raw.trim() : "";

    return trimmed
        ? {
              q: trimmed
          }
        : {};
};

interface ListSearch {
    q?: string;
    readingTime?: ReadingTimeFilter;
}

const parseListSearch = (search: Record<string, unknown>): ListSearch => {
    const parsed = parseSearchQuery(search);
    const readingTime = toReadingTimeFilter(search["readingTime"]);

    return readingTime
        ? {
              ...parsed,
              readingTime
          }
        : parsed;
};

const home = {
    label: "page.home",
    searchLabel: "page.homeSearch"
} as const;

const pages = {
    "/archive": {
        label: "page.archive",
        searchLabel: "page.archiveSearch"
    },
    "/reader": {
        label: "page.reader"
    },
    "/settings": {
        label: "page.settings"
    },
    "/share": {
        label: "bookmark.addTitle"
    },
    "/signin": {
        label: "auth.signInTitle"
    },
    "/signup": {
        label: "auth.signUpTitle"
    },
    "/tags": {
        label: "page.tags",
        searchLabel: "page.tagSearch"
    }
} as const;

type Page = typeof home | (typeof pages)[keyof typeof pages];

const pagePrefixes = Object.entries(pages);

const getPage = (pathname: string): Page => pagePrefixes.find(([prefix]) => pathname.startsWith(prefix))?.[1] ?? home;

const tagPathPrefix = "/tags/";

const getTagParam = (pathname: string): string | null => {
    if (!pathname.startsWith(tagPathPrefix)) return null;

    const tag = decodeURIComponent(pathname.slice(tagPathPrefix.length).replace(/\/+$/u, ""));

    return tag || null;
};

const getSearchLabel = (pathname: string): string => {
    const page = getPage(pathname);

    return "searchLabel" in page ? page.searchLabel : home.searchLabel;
};

const getPageTitle = (label: string, translate: TFunction): string => translate("page.title", { page: label });

const getDocumentTitle = (pathname: string, isNotFound: boolean, translate: TFunction): string =>
    getPageTitle(translate(isNotFound ? "page.notFound" : getPage(pathname).label), translate);

const minimumItemCount = 1;
const unmeasurableRowHeight = 0;

const countFirstViewItems = ({
    columns,
    gridTop,
    rowHeight,
    viewportHeight
}: {
    columns: number;
    gridTop: number;
    rowHeight: number;
    viewportHeight: number;
}): number => {
    if (columns < minimumItemCount || rowHeight <= unmeasurableRowHeight) return minimumItemCount;

    return columns * Math.ceil(Math.max(viewportHeight - gridTop, rowHeight) / rowHeight);
};

export {
    countFirstViewItems,
    getDocumentTitle,
    getPage,
    getPageTitle,
    getSearchLabel,
    getTagParam,
    type ListSearch,
    parseListSearch,
    parseSearch,
    parseSearchQuery,
    stringifySearch,
    toReadingTimeFilter
};
