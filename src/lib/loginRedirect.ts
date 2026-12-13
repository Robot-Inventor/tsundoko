const appPaths = ["/", "/archive", "/settings"] as const;
const tagPath = /^\/tags\/[^/?#]+$/u;
const origin = "https://tsundoko.invalid";

const isRelativePath = (value: unknown): value is string =>
    typeof value === "string" && value.startsWith("/") && !value.startsWith("//");

const isLoginRedirect = (value: unknown): value is string => {
    if (value === "/share") {
        return true;
    }

    if (!isRelativePath(value)) {
        return false;
    }

    const url = new URL(value, origin);

    return url.origin === origin && (appPaths.some((path) => path === url.pathname) || tagPath.test(url.pathname));
};

export { isLoginRedirect };
