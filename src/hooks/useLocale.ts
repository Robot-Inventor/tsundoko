import { createContext, useContext, useEffect } from "react";
import { getPage, getPageTitle } from "../lib/search";
import type { Locale } from "../lib/i18n";
import { useLocation } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

interface LocaleContextValue {
    locale: Locale;
    setLocale: (locale: Locale) => void;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

const useLocale = (): LocaleContextValue => {
    const value = useContext(LocaleContext);

    if (!value) {
        throw new Error("LocaleProvider is missing");
    }

    return value;
};

const useDocumentLocale = (): void => {
    const { pathname } = useLocation();
    const { locale } = useLocale();
    const { t: translate } = useTranslation();

    useEffect(() => {
        document.documentElement.lang = locale;
        document.title = getPageTitle(translate(getPage(pathname).label), translate);
    }, [locale, pathname, translate]);
};

export { LocaleContext, useDocumentLocale, useLocale };
