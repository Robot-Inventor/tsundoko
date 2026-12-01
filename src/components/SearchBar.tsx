import { type ReactNode, useLayoutEffect } from "react";
import { SearchIcon, XIcon } from "lucide-react";
import { Input } from "./ui/Input";
import type { UseSearchResult } from "../hooks/useSearch";
import { getSearchLabel } from "../lib/page-title";
import { useLocation } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

interface SearchBarProps {
    mobile?: boolean;
    search: UseSearchResult;
}

const SearchBar = ({ mobile = false, search }: SearchBarProps): ReactNode => {
    const { clearSearch, runSearch, searchOpen, searchText, setSearchText } = search;
    const inputRef = mobile ? search.mobileSearchInput : search.desktopSearchInput;
    const { pathname } = useLocation();
    const { t: translate } = useTranslation();
    const label = translate(getSearchLabel(pathname));

    useLayoutEffect(() => {
        if (!mobile) {
            return;
        }

        if (searchOpen) {
            inputRef.current?.focus();
        } else {
            inputRef.current?.blur();
        }
    }, [inputRef, mobile, searchOpen]);

    return (
        <form
            className={mobile ? "w-full" : ""}
            noValidate
            onSubmit={(event) => {
                event.preventDefault();
                runSearch();
            }}
            role="search"
        >
            <div className="relative w-full">
                <SearchIcon
                    aria-hidden="true"
                    className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
                {/* Android Chrome also renders a native clear button next to the custom one. */}
                <Input
                    aria-label={label}
                    autoCapitalize="none"
                    autoComplete="off"
                    autoCorrect="off"
                    className="h-10 pl-8 pr-8 [&::-webkit-search-cancel-button]:appearance-none"
                    onChange={(event) => {
                        setSearchText(event.currentTarget.value);
                    }}
                    onKeyDown={(event) => {
                        if (event.key === "Enter" && event.nativeEvent.isComposing) {
                            event.preventDefault();
                        }

                        if (event.key === "Escape" && !event.nativeEvent.isComposing) {
                            event.preventDefault();
                            event.currentTarget.blur();
                        }
                    }}
                    placeholder={label}
                    ref={inputRef}
                    spellCheck={false}
                    type="search"
                    value={searchText}
                />
                {searchText !== "" && (
                    <button
                        aria-label={translate("common.clearSearch")}
                        className="absolute end-1 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:focus-outline dark:hover:bg-muted/50"
                        onClick={() => {
                            clearSearch();
                            inputRef.current?.focus();
                        }}
                        onMouseDown={(event) => {
                            event.preventDefault();
                        }}
                        type="button"
                    >
                        <XIcon aria-hidden="true" className="size-4" />
                    </button>
                )}
            </div>
        </form>
    );
};

export { SearchBar };
