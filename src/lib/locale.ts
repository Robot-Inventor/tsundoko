type Locale = "ja" | "en";

const localeCookieName = "locale";
const localeStorageKey = "locale";

// oxlint-disable-next-line no-magic-numbers -- Seconds in a year are self-explanatory here.
const localeCookieMaxAgeSeconds = 60 * 60 * 24 * 365;

const isLocale = (value: unknown): value is Locale => value === "ja" || value === "en";

const detectLocale = (): Locale => {
    if (typeof window === "undefined") {
        return "en";
    }

    try {
        const saved = window.localStorage.getItem(localeStorageKey);

        if (isLocale(saved)) {
            return saved;
        }
    } catch {
        // Storage may be unavailable; the cookie still records the choice.
    }

    const preferred = navigator.languages[0] ?? navigator.language;

    return preferred.toLowerCase().startsWith("ja") ? "ja" : "en";
};

const saveLocale = (locale: Locale): void => {
    try {
        window.localStorage.setItem(localeStorageKey, locale);
    } catch {
        // Storage may be unavailable; the cookie still records the choice.
    }

    document.cookie = `${localeCookieName}=${locale}; path=/; max-age=${String(localeCookieMaxAgeSeconds)}; samesite=lax`;
};

export { type Locale, detectLocale, isLocale, localeCookieName, saveLocale };
