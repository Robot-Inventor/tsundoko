type AppTheme = "light" | "dark";

const themeCookieName = "theme";

// oxlint-disable-next-line no-magic-numbers -- Seconds in a year are self-explanatory here.
const themeCookieMaxAgeSeconds = 60 * 60 * 24 * 365;

const currentTheme = (): AppTheme => (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

const syncThemeCookie = (): void => {
    document.cookie = `${themeCookieName}=${currentTheme()}; path=/; max-age=${String(themeCookieMaxAgeSeconds)}; samesite=lax`;
};

export { type AppTheme, currentTheme, syncThemeCookie, themeCookieName };
