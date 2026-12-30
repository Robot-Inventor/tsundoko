import { type Locale, getI18n, readBrowserTimeZone, saveLocale, saveTimeZone, setActiveLocale } from "../lib/i18n";
import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import { I18nextProvider } from "react-i18next";
import { LocaleContext } from "../hooks/useLocale";

// oxlint-disable-next-line no-empty-function -- The browser time zone does not emit change events.
const unsubscribeTimeZone = (): void => {};

const subscribeTimeZone = (): (() => void) => unsubscribeTimeZone;

const LocaleProvider = ({
    children,
    initialLocale,
    initialTimeZone
}: {
    children: ReactNode;
    initialLocale: Locale;
    initialTimeZone: string;
}): ReactNode => {
    const [locale, setLocale] = useState<Locale>(initialLocale);
    const timeZone = useSyncExternalStore(subscribeTimeZone, readBrowserTimeZone, () => initialTimeZone);

    useEffect(() => {
        setActiveLocale(locale);
    }, [locale]);

    useEffect(() => {
        if (timeZone !== initialTimeZone) {
            saveTimeZone(timeZone);
        }
    }, [initialTimeZone, timeZone]);

    const changeLocale = (next: Locale): void => {
        if (next === locale) {
            return;
        }

        setActiveLocale(next);
        setLocale(next);
        saveLocale(next);
    };

    return (
        <I18nextProvider i18n={getI18n(locale)}>
            <LocaleContext value={{ locale, setLocale: changeLocale, timeZone }}>{children}</LocaleContext>
        </I18nextProvider>
    );
};

export { LocaleProvider };
