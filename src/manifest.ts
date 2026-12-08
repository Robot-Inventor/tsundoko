// oxlint-disable eslint-core-js/camelcase

import type { AppTheme } from "./lib/theme";
import type { Locale } from "./lib/locale";

interface AppIcon {
    purpose?: "maskable";
    sizes: string;
    src: string;
    type: string;
}

const manifestColors = {
    dark: {
        background: "#0a0a0a",
        theme: "#0a0a0a"
    },
    light: {
        background: "#ffffff",
        theme: "#ffffff"
    }
} as const satisfies Record<AppTheme, { background: string; theme: string }>;

const appIcons = (theme: AppTheme): AppIcon[] => [
    {
        sizes: "192x192",
        src: `/icons/${theme}/icon-192.png`,
        type: "image/png"
    },
    {
        sizes: "512x512",
        src: `/icons/${theme}/icon-512.png`,
        type: "image/png"
    },
    {
        purpose: "maskable",
        sizes: "512x512",
        src: `/icons/${theme}/icon-maskable-512.png`,
        type: "image/png"
    }
];

const shortcutIcons = (theme: AppTheme): AppIcon[] => appIcons(theme).filter((icon) => icon.sizes === "192x192");

const shortcutNames = {
    en: {
        archive: "Archive",
        home: "Home"
    },
    ja: {
        archive: "アーカイブ",
        home: "ホーム"
    }
} as const satisfies Record<Locale, { archive: string; home: string }>;

const appManifest = (theme: AppTheme, locale: Locale): Record<string, unknown> => ({
    background_color: manifestColors[theme].background,
    description: "Lightweight, AI-first bookmarking app",
    dir: "ltr",
    display: "standalone",
    icons: appIcons(theme),
    id: "/",
    lang: locale,
    name: "Tsundoko",
    scope: "/",
    share_target: {
        action: "/share",
        method: "GET",
        params: {
            text: "text",
            title: "title",
            url: "url"
        }
    },
    short_name: "Tsundoko",
    shortcuts: [
        {
            icons: shortcutIcons(theme),
            name: shortcutNames[locale].home,
            url: "/"
        },
        {
            icons: shortcutIcons(theme),
            name: shortcutNames[locale].archive,
            url: "/archive"
        }
    ],
    start_url: "/",
    theme_color: manifestColors[theme].theme
});

interface ThemePreference {
    cookie?: string | undefined;
    hint?: string | undefined;
}

const parseTheme = ({ cookie, hint }: ThemePreference): AppTheme => {
    const hinted = hint?.replaceAll('"', "").trim();

    if (hinted === "dark" || hinted === "light") {
        return hinted;
    }

    return cookie === "dark" ? "dark" : "light";
};

export { appManifest, parseTheme };
