import { type Locale, isLocale, locales } from "./i18n";
import Negotiator from "negotiator";

const preferredLocaleFromAcceptLanguage = (header: string): Locale => {
    const preferred = new Negotiator({
        headers: {
            "accept-language": header
        }
    }).language(locales);

    return isLocale(preferred) ? preferred : "en";
};

export { preferredLocaleFromAcceptLanguage };
