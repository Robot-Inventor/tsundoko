import { secondsPerYear } from "./durations";

type AppTheme = "light" | "dark";

const themeCookieName = "theme";

const themeCookieMaxAgeSeconds = secondsPerYear;

const currentTheme = (): AppTheme => (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

const syncThemeCookie = (): void => {
    document.cookie = `${themeCookieName}=${currentTheme()}; path=/; max-age=${String(themeCookieMaxAgeSeconds)}; samesite=lax`;
};

export { type AppTheme, currentTheme, syncThemeCookie, themeCookieName };
