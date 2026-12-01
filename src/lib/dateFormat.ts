import type { Locale } from "./locale";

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

export { formatDateTime, formatPublishedAt };
