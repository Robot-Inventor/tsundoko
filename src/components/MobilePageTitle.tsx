import { getPage, getTagParam } from "../lib/page-title";
import type { ReactNode } from "react";
import { cn } from "../lib/utils";
import { usePresentedLocation } from "../hooks/usePresentedLocation";
import { useTranslation } from "react-i18next";

const MobilePageTitle = ({ query, searchOpen }: { query: string; searchOpen: boolean }): ReactNode => {
    const { pathname } = usePresentedLocation();
    const { t: translate } = useTranslation();
    const page = getPage(pathname);
    const pageLabel = getTagParam(pathname) ?? translate(page.label);
    const label = query === "" ? pageLabel : translate("search.resultsFor", { query });

    return (
        <h1
            aria-label={label}
            className={cn(
                "absolute left-1/2 top-[calc(env(safe-area-inset-top)_+_1.75rem)] max-w-[calc(100%_-_8rem)] -translate-x-1/2 -translate-y-1/2 truncate text-base font-semibold transition-opacity duration-200 md:hidden motion-reduce:transition-none",
                searchOpen && "opacity-0"
            )}
            inert={searchOpen}
            title={label}
        >
            {label}
        </h1>
    );
};

export { MobilePageTitle };
