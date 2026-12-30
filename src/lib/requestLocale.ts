import {
    type Locale,
    detectLocale,
    isLocale,
    localeCookieName,
    parseTimeZone,
    readBrowserTimeZone,
    timeZoneCookieName
} from "./i18n";
import { createIsomorphicFn } from "@tanstack/react-start";
import { shareLaunchMetaName } from "./share";

const readFirstAcceptedLanguage = (header: string): Locale => {
    const preferred = header.split(",")[0]?.trim().toLowerCase() ?? "";

    return preferred.startsWith("ja") ? "ja" : "en";
};

const readFallbackLocale = createIsomorphicFn()
    .server(async (): Promise<Locale> => {
        const { getCookie, getRequestHeader } = await import("@tanstack/react-start/server");
        const cookie = getCookie(localeCookieName);

        if (isLocale(cookie)) return cookie;

        return readFirstAcceptedLanguage(getRequestHeader("accept-language") ?? "");
    })
    .client((): Locale => detectLocale());

const readFallbackTimeZone = createIsomorphicFn()
    .server(async (): Promise<string> => {
        const { getCookie } = await import("@tanstack/react-start/server");

        return parseTimeZone(getCookie(timeZoneCookieName));
    })
    .client((): string => readBrowserTimeZone());

const readTrustedShareLaunch = createIsomorphicFn()
    .server(async (): Promise<boolean> => {
        const { getGlobalStartContext } = await import("@tanstack/react-start");

        return getGlobalStartContext()?.trustedShareLaunch ?? false;
    })
    .client((): boolean => document.querySelector(`meta[name="${shareLaunchMetaName}"]`) !== null);

export { readFallbackLocale, readFallbackTimeZone, readTrustedShareLaunch };
