import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
// oxlint-disable id-length -- "q" is the search parameter name defined by the URL.

import { parseListSearch, parseSearchQuery } from "../lib/searchQuery";
import type { ReadingTimeFilter } from "../lib/bookmark";
import { useNavigate } from "@tanstack/react-router";
import { usePresentedLocation } from "./usePresentedLocation";

const desktopLayout = "(min-width: 48rem)";

interface UseSearchResult {
    clearSearch: () => void;
    closeSearch: () => void;
    desktopSearchInput: React.RefObject<HTMLInputElement | null>;
    finishLoading: (query: string) => void;
    isListLoading: boolean;
    isSearching: boolean;
    mobileSearchInput: React.RefObject<HTMLInputElement | null>;
    openSearch: () => void;
    query: string;
    readingTime: ReadingTimeFilter | null;
    runSearch: () => void;
    searchOpen: boolean;
    searchText: string;
    setSearchText: (value: string) => void;
    startListLoading: () => void;
}

const useListSearch = (search: Record<string, unknown>): { query: string; readingTime: ReadingTimeFilter | null } => {
    const parsed = parseListSearch(search);

    return {
        query: parsed.q ?? "",
        readingTime: parsed.readingTime ?? null
    };
};

const useSearchShortcuts = (searchEnabled: boolean, closeSearch: () => void, focusSearch: () => void): void => {
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent): void => {
            const { target } = event;
            const typing =
                target instanceof HTMLElement &&
                (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);

            const modifier = event.ctrlKey || event.metaKey;
            const shortcut =
                searchEnabled &&
                !event.altKey &&
                ((modifier && !event.shiftKey && event.code === "KeyK") || (!modifier && event.key === "/" && !typing));

            if (shortcut) {
                event.preventDefault();
                focusSearch();
            }
        };

        window.addEventListener("keydown", onKeyDown);
        const desktop = window.matchMedia(desktopLayout);
        const closeOnDesktop = (event: MediaQueryListEvent): void => {
            if (event.matches) {
                closeSearch();
            }
        };

        desktop.addEventListener("change", closeOnDesktop);

        return (): void => {
            window.removeEventListener("keydown", onKeyDown);
            desktop.removeEventListener("change", closeOnDesktop);
        };
    }, [closeSearch, focusSearch, searchEnabled]);
};

type SearchState = Pick<
    UseSearchResult,
    "finishLoading" | "isListLoading" | "isSearching" | "searchText" | "setSearchText" | "startListLoading"
>;

const useSearchState = (query: string): SearchState => {
    const [draft, setDraft] = useState({ query, text: query });
    const [progressQuery, setProgressQuery] = useState(query);
    const [isListLoading, setIsListLoading] = useState(false);

    if (draft.query !== query) {
        setDraft({ query, text: query });
    }

    const setSearchText = useCallback(
        (value: string): void => {
            setDraft({ query, text: value });
        },
        [query]
    );

    const finishLoading = useCallback((settledQuery: string): void => {
        setProgressQuery(settledQuery);
        setIsListLoading(false);
    }, []);

    const startListLoading = useCallback((): void => {
        setIsListLoading(true);
    }, []);

    return {
        finishLoading,
        isListLoading,
        isSearching: progressQuery !== query,
        searchText: draft.text,
        setSearchText,
        startListLoading
    };
};

const useSearch = (searchEnabled: boolean, pathname: string): UseSearchResult => {
    const navigate = useNavigate();
    const { search } = usePresentedLocation();
    const { query, readingTime } = useListSearch({ ...search });

    const { finishLoading, isListLoading, isSearching, searchText, setSearchText, startListLoading } =
        useSearchState(query);

    const [searchOpen, setSearchOpen] = useState(false);
    const [previousPathname, setPreviousPathname] = useState(pathname);
    const desktopSearchInput = useRef<HTMLInputElement>(null);
    const mobileSearchInput = useRef<HTMLInputElement>(null);

    if (previousPathname !== pathname) {
        setPreviousPathname(pathname);
        setSearchOpen(false);
        finishLoading(query);
    }

    const openSearch = useCallback((): void => {
        setSearchOpen(true);
    }, []);

    const navigateSearch = useCallback(
        (next: string): void => {
            if (next !== query) {
                void navigate({ search: parseSearchQuery({ q: next }), to: "." });
            }
        },
        [navigate, query]
    );

    const runSearch = useCallback((): void => {
        const next = searchText.trim();
        setSearchText(next);
        setSearchOpen(false);
        navigateSearch(next);
    }, [navigateSearch, searchText, setSearchText]);

    const clearSearch = useCallback((): void => {
        setSearchText("");
        navigateSearch("");
    }, [navigateSearch, setSearchText]);

    const closeSearch = useCallback((): void => {
        setSearchText(query);
        setSearchOpen(false);
    }, [query, setSearchText]);

    const focusSearch = useCallback((): void => {
        if (window.matchMedia(desktopLayout).matches) {
            desktopSearchInput.current?.focus();
        } else if (searchOpen) {
            mobileSearchInput.current?.focus();
        } else {
            setSearchOpen(true);
        }
    }, [searchOpen]);

    useSearchShortcuts(searchEnabled, closeSearch, focusSearch);

    return {
        clearSearch,
        closeSearch,
        desktopSearchInput,
        finishLoading,
        isListLoading,
        isSearching,
        mobileSearchInput,
        openSearch,
        query,
        readingTime,
        runSearch,
        searchOpen: searchEnabled && searchOpen,
        searchText,
        setSearchText,
        startListLoading
    };
};

const SearchContext = createContext<UseSearchResult | null>(null);

const useSearchContext = (): UseSearchResult => {
    const context = useContext(SearchContext);

    if (!context) {
        throw new Error("useSearchContext requires the search context from AppLayout.");
    }

    return context;
};

export { type UseSearchResult, SearchContext, desktopLayout, useSearch, useSearchContext };
