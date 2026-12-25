// oxlint-disable eslint-core-js/camelcase

import type { AppTheme, Locale } from "./lib/i18n";

const manifestColors = {
    dark: {
        background: "#0a0a0a",
        theme: "#0a0a0a"
    },
    light: {
        background: "#ffffff",
        theme: "#ffffff"
    }
} as const;

const shortcutNames = {
    en: {
        archive: "Archive",
        home: "Home"
    },
    ja: {
        archive: "アーカイブ",
        home: "ホーム"
    }
} as const;

const appManifest = (theme: AppTheme, locale: Locale): Record<string, unknown> => {
    const icons = [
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
    ] as const;

    const shortcutIcons = icons.filter((icon) => icon.sizes === "192x192");

    return {
        background_color: manifestColors[theme].background,
        description: "Lightweight, AI-first bookmarking app",
        dir: "ltr",
        display: "standalone",
        icons,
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
                icons: shortcutIcons,
                name: shortcutNames[locale].home,
                url: "/"
            },
            {
                icons: shortcutIcons,
                name: shortcutNames[locale].archive,
                url: "/archive"
            }
        ],
        start_url: "/",
        theme_color: manifestColors[theme].theme
    };
};

const parseTheme = ({ cookie, hint }: { cookie?: string | undefined; hint?: string | undefined }): AppTheme => {
    const hinted = hint?.replaceAll('"', "").trim();

    if (hinted === "dark" || hinted === "light") return hinted;

    return cookie === "dark" ? "dark" : "light";
};

export { appManifest, parseTheme };
