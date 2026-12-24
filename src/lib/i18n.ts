import { type ErrorCode, isErrorCode, secondsPerYear } from "./http";
import i18n, { use as registerPlugin, t as translate } from "i18next";
import en from "../locales/en.json";
import { initReactI18next } from "react-i18next";
import ja from "../locales/ja.json";
import { type } from "arktype";

const localeValues = ["ja", "en"] as const;

const localeSchema = type.enumerated(...localeValues);

type Locale = typeof localeSchema.infer;

const localeCookieName = "locale";
const localeStorageKey = "locale";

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

    document.cookie = `${localeCookieName}=${locale}; path=/; max-age=${String(secondsPerYear)}; samesite=lax`;
};

const dateTimeFormatters = {
    en: new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }),
    ja: new Intl.DateTimeFormat("ja-JP", { dateStyle: "medium", timeStyle: "short" })
} as const satisfies Record<Locale, Intl.DateTimeFormat>;

const calendarDateFormatters = {
    en: new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }),
    ja: new Intl.DateTimeFormat("ja-JP", { dateStyle: "medium", timeZone: "UTC" })
} as const satisfies Record<Locale, Intl.DateTimeFormat>;

const isCalendarDate = (date: Date): boolean =>
    date.getTime() === Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());

const formatDateTime = (locale: Locale, isoDate: string | null, emptyLabel: string): string =>
    isoDate ? dateTimeFormatters[locale].format(new Date(isoDate)) : emptyLabel;

const formatPublishedAt = (locale: Locale, isoDate: string | null, emptyLabel: string): string => {
    if (!isoDate) {
        return emptyLabel;
    }

    const date = new Date(isoDate);

    return isCalendarDate(date) ? calendarDateFormatters[locale].format(date) : dateTimeFormatters[locale].format(date);
};

const apiErrorBody = type({
    error: {
        code: "string"
    }
});

const errorMessage = (code: ErrorCode): string => translate(`errors.${code}`);

const apiErrorCode = (body: unknown): string => {
    const parsed = apiErrorBody(body);

    return parsed instanceof type.errors ? "" : parsed.error.code;
};

const apiErrorMessage = (body: unknown, fallback: ErrorCode): string => {
    const code = apiErrorCode(body);

    return errorMessage(isErrorCode(code) ? code : fallback);
};

const authErrorMessage = (
    error: { code?: string | undefined; message?: string | undefined },
    fallback: ErrorCode
): string => {
    if (error.code && isErrorCode(error.code)) {
        return errorMessage(error.code);
    }

    return error.message?.length ? error.message : errorMessage(fallback);
};

const xHandle = /^X ?[（(]@(?<handle>[^)）]+)[)）]$/u;

const formatSiteName = (siteName: string, locale: Locale): string => {
    const matched = xHandle.exec(siteName);
    const handle = matched?.groups?.["handle"];

    if (!handle) {
        return siteName;
    }

    return locale === "ja" ? `X（@${handle}）` : `X (@${handle})`;
};

const formatPasskeyName = (name: string, locale: Locale, japaneseFallback: string): string =>
    locale === "ja" && name === "Passkey" ? japaneseFallback : name;

type AppTheme = "light" | "dark";

const themeCookieName = "theme";

const currentTheme = (): AppTheme => (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

const syncThemeCookie = (): void => {
    document.cookie = `${themeCookieName}=${currentTheme()}; path=/; max-age=${String(secondsPerYear)}; samesite=lax`;
};

const resources = {
    en: {
        translation: en
    },
    ja: {
        translation: ja
    }
} as const;

registerPlugin(initReactI18next)
    .init({
        fallbackLng: "en",
        interpolation: {
            escapeValue: false
        },
        keySeparator: false,
        lng: detectLocale(),
        resources
    })
    .catch(() => null);

export {
    apiErrorCode,
    apiErrorMessage,
    type AppTheme,
    authErrorMessage,
    currentTheme,
    detectLocale,
    errorMessage,
    formatDateTime,
    formatPasskeyName,
    formatPublishedAt,
    formatSiteName,
    i18n,
    isLocale,
    type Locale,
    localeCookieName,
    localeSchema,
    resources,
    saveLocale,
    syncThemeCookie,
    themeCookieName
};
