import { secondsPerYear } from "./durations";
import { type } from "arktype";

const localeValues = ["ja", "en"] as const;

const localeSchema = type.enumerated(...localeValues);

type Locale = typeof localeSchema.infer;

const localeCookieName = "locale";
const localeStorageKey = "locale";

const localeCookieMaxAgeSeconds = secondsPerYear;

const isLocale = (value: unknown): value is Locale => localeSchema.allows(value);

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

export { type Locale, detectLocale, isLocale, localeCookieName, localeSchema, saveLocale };
