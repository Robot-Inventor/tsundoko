import type { TFunction } from "i18next";

const home = {
    label: "page.home",
    searchLabel: "page.homeSearch"
} as const;

const pages = {
    "/archive": {
        label: "page.archive",
        searchLabel: "page.archiveSearch"
    },
    "/login": {
        label: "auth.loginTitle"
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
    "/signup": {
        label: "auth.signupTitle"
    },
    "/tags": {
        label: "page.tags",
        searchLabel: "page.tagSearch"
    }
} as const;

type Page = typeof home | (typeof pages)[keyof typeof pages];

const pagePrefixes = Object.entries(pages);

const getPage = (pathname: string): Page => {
    const [, page = home] = pagePrefixes.find(([prefix]) => pathname.startsWith(prefix)) ?? [];

    return page;
};

const tagPathPrefix = "/tags/";

const getTagParam = (pathname: string): string | null => {
    if (!pathname.startsWith(tagPathPrefix)) {
        return null;
    }

    // Strip the trailing separator before decoding so an encoded slash stays part of the tag.
    const tag = decodeURIComponent(pathname.slice(tagPathPrefix.length).replace(/\/+$/u, ""));

    return tag === "" ? null : tag;
};

const getSearchLabel = (pathname: string): string => {
    const page = getPage(pathname);

    return "searchLabel" in page ? page.searchLabel : home.searchLabel;
};

const getPageTitle = (label: string, translate: TFunction): string => translate("page.title", { page: label });

export { getTagParam, getPage, getPageTitle, getSearchLabel };
