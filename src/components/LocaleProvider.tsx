import { type Locale, i18n, saveLocale } from "../lib/i18n";
import { type ReactNode, useState } from "react";
import { LocaleContext } from "../hooks/useLocale";

const LocaleProvider = ({ children }: { children: ReactNode }): ReactNode => {
    const [activeLocale, setActiveLocale] = useState<Locale>(() => (i18n.language.startsWith("ja") ? "ja" : "en"));

    const setLocale = (next: Locale): void => {
        if (next === activeLocale) {
            return;
        }

        setActiveLocale(next);
        void i18n.changeLanguage(next);
        saveLocale(next);
    };

    return <LocaleContext value={{ locale: activeLocale, setLocale }}>{children}</LocaleContext>;
};

export { LocaleProvider };
