import type { Locale } from "./locale";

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

export { formatPasskeyName, formatSiteName };
