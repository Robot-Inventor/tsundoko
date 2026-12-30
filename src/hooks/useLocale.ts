import { createContext, useContext, useEffect } from "react";
import { useLocation, useRouterState } from "@tanstack/react-router";
import type { Locale } from "../lib/i18n";
import { getDocumentTitle } from "../lib/search";
import { useTranslation } from "react-i18next";

interface LocaleContextValue {
    locale: Locale;
    setLocale: (locale: Locale) => void;
    timeZone: string;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

const lastMatchIndex = -1;

const useLocale = (): LocaleContextValue => {
    const value = useContext(LocaleContext);

    if (!value) throw new Error("LocaleProvider is missing");

    return value;
};

const useDocumentLocale = (): void => {
    const { pathname } = useLocation();
    const { locale } = useLocale();
    const { t: translate } = useTranslation();
    const isNotFound = useRouterState({
        select: (state) => {
            const last = state.matches.at(lastMatchIndex);

            // oxlint-disable-next-line no-underscore-dangle -- TanStack Router marks unmatched routes with `_notFound`.
            return last?.status === "notFound" || last?._notFound === true;
        }
    });

    useEffect(() => {
        document.documentElement.lang = locale;
        document.title = getDocumentTitle(pathname, isNotFound, translate);
    }, [isNotFound, locale, pathname, translate]);
};

export { LocaleContext, useDocumentLocale, useLocale };
