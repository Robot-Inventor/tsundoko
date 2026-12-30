import { type ErrorCode, isErrorCode, secondsPerYear } from "./http";
import { type i18n as I18n, type TOptions, createInstance } from "i18next";
import en from "../locales/en.json";
import ja from "../locales/ja.json";
import { type } from "arktype";

const locales = ["en", "ja"] as const;

const localeSchema = type.enumerated(...locales);

type Locale = typeof localeSchema.infer;

const localeCookieName = "locale";
const localeStorageKey = "locale";

const isLocale = (value: unknown): value is Locale => localeSchema.allows(value);

const readCookieValue = (name: string): string | null => {
    if (typeof document === "undefined") return null;

    for (const part of document.cookie.split(";")) {
        const [rawName, ...rawValue] = part.trim().split("=");

        if (rawName === name) {
            try {
                return decodeURIComponent(rawValue.join("="));
            } catch {
                return null;
            }
        }
    }

    return null;
};

const readBrowserLocale = (): Locale | null => {
    if (typeof document !== "undefined") {
        const cookieValue = readCookieValue(localeCookieName);

        if (isLocale(cookieValue)) return cookieValue;
    }

    if (typeof window === "undefined") return null;

    try {
        const saved = window.localStorage.getItem(localeStorageKey);

        if (isLocale(saved)) return saved;
    } catch {
        // Storage may be unavailable; the cookie still records the choice.
    }

    return null;
};

const detectLocale = (): Locale => {
    if (typeof window === "undefined") return "en";

    const saved = readBrowserLocale();

    if (saved) return saved;

    const preferred = navigator.languages[0] ?? navigator.language;

    return preferred.toLowerCase().startsWith("ja") ? "ja" : "en";
};

const saveLocale = (locale: Locale): void => {
    if (typeof window === "undefined") return;

    try {
        window.localStorage.setItem(localeStorageKey, locale);
    } catch {
        // Storage may be unavailable; the cookie still records the choice.
    }

    document.cookie = `${localeCookieName}=${locale}; path=/; max-age=${String(secondsPerYear)}; samesite=lax`;
};

const timeZoneCookieName = "tz";
const defaultTimeZone = "UTC";
const browserTimeZone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
const validationTimestampMs = 0;

const parseTimeZone = (value: unknown): string => {
    if (typeof value !== "string" || value === "") return defaultTimeZone;

    try {
        const formatter = new Intl.DateTimeFormat("en-US", { timeZone: value });
        formatter.format(validationTimestampMs);

        return value;
    } catch {
        return defaultTimeZone;
    }
};

const readBrowserTimeZone = (): string => {
    if (typeof window === "undefined") return defaultTimeZone;

    return parseTimeZone(browserTimeZone);
};

const saveTimeZone = (timeZone: string): void => {
    if (typeof window === "undefined") return;

    document.cookie = `${timeZoneCookieName}=${parseTimeZone(timeZone)}; path=/; max-age=${String(secondsPerYear)}; samesite=lax`;
};

const localeTags = {
    en: "en-US",
    ja: "ja-JP"
} as const satisfies Record<Locale, string>;

const dateTimeFormatters = new Map<string, Intl.DateTimeFormat>();

const dateTimeFormatter = (locale: Locale, timeZone: string): Intl.DateTimeFormat => {
    const key = `${locale}:${timeZone}`;
    const cached = dateTimeFormatters.get(key);

    if (cached) return cached;

    const formatter = new Intl.DateTimeFormat(localeTags[locale], {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone
    });

    dateTimeFormatters.set(key, formatter);

    return formatter;
};

const calendarDateFormatters = {
    en: new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }),
    ja: new Intl.DateTimeFormat("ja-JP", { dateStyle: "medium", timeZone: "UTC" })
} as const satisfies Record<Locale, Intl.DateTimeFormat>;

interface DateFormatContext {
    locale: Locale;
    timeZone: string;
}

const formatDateTime = ({ locale, timeZone }: DateFormatContext, isoDate: string | null, emptyLabel: string): string =>
    isoDate ? dateTimeFormatter(locale, timeZone).format(new Date(isoDate)) : emptyLabel;

const formatPublishedAt = (
    { locale, timeZone }: DateFormatContext,
    isoDate: string | null,
    emptyLabel: string
): string => {
    if (!isoDate) return emptyLabel;

    const date = new Date(isoDate);
    const isCalendarDate = date.getTime() === Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());

    return isCalendarDate
        ? calendarDateFormatters[locale].format(date)
        : dateTimeFormatter(locale, timeZone).format(date);
};

const apiErrorBody = type({
    error: {
        code: "string"
    }
});

const apiErrorCode = (body: unknown): string => {
    const parsed = apiErrorBody(body);

    return parsed instanceof type.errors ? "" : parsed.error.code;
};

const xHandle = /^X ?[（(]@(?<handle>[^)）]+)[)）]$/u;

const formatSiteName = (siteName: string, locale: Locale): string => {
    const handle = xHandle.exec(siteName)?.groups?.["handle"];

    if (!handle) return siteName;

    return locale === "ja" ? `X（@${handle}）` : `X (@${handle})`;
};

const formatPasskeyName = (name: string, locale: Locale, japaneseFallback: string): string =>
    locale === "ja" && name === "Passkey" ? japaneseFallback : name;

type AppTheme = "light" | "dark";

const themeCookieName = "theme";

const currentTheme = (): AppTheme => {
    if (typeof window === "undefined") return "light";

    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
};

const syncThemeCookie = (): void => {
    if (typeof window === "undefined") return;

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

const createI18n = (locale: Locale): I18n => {
    const instance = createInstance();

    void instance.init({
        fallbackLng: "en",
        initAsync: false,
        interpolation: {
            escapeValue: false
        },
        keySeparator: false,
        lng: locale,
        resources
    });

    return instance;
};

const i18nByLocale: Record<Locale, I18n> = {
    en: createI18n("en"),
    ja: createI18n("ja")
};

let activeLocale: Locale = "en";

const getI18n = (locale: Locale): I18n => i18nByLocale[locale];

const setActiveLocale = (locale: Locale): void => {
    activeLocale = locale;
};

const translate = (key: string, options?: TOptions): string => {
    const instance = i18nByLocale[activeLocale];

    return options ? instance.t(key, options) : instance.t(key);
};

const errorMessage = (code: ErrorCode): string => translate(`errors.${code}`);

const apiErrorMessage = (body: unknown, fallback: ErrorCode): string => {
    const code = apiErrorCode(body);

    return errorMessage(isErrorCode(code) ? code : fallback);
};

const authErrorMessage = (
    error: { code?: string | undefined; message?: string | undefined },
    fallback: ErrorCode
): string => {
    if (error.code && isErrorCode(error.code)) return errorMessage(error.code);

    return error.message?.length ? error.message : errorMessage(fallback);
};

export {
    apiErrorCode,
    apiErrorMessage,
    type AppTheme,
    type DateFormatContext,
    authErrorMessage,
    currentTheme,
    detectLocale,
    errorMessage,
    formatDateTime,
    formatPasskeyName,
    formatPublishedAt,
    formatSiteName,
    getI18n,
    isLocale,
    type Locale,
    localeCookieName,
    localeSchema,
    locales,
    parseTimeZone,
    readBrowserLocale,
    readBrowserTimeZone,
    resources,
    saveLocale,
    saveTimeZone,
    setActiveLocale,
    syncThemeCookie,
    themeCookieName,
    timeZoneCookieName,
    translate
};
