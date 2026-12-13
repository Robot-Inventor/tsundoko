import { ensureShareConfirmation, shareLaunchOrigin } from "./shareTarget";

const appPaths = ["/", "/archive", "/settings", "/share"] as const;
const tagPath = /^\/tags\/[^/?#]+$/u;

const isRelativePath = (value: unknown): value is string =>
    typeof value === "string" && value.startsWith("/") && !value.startsWith("//");

const isLoginRedirect = (value: unknown): value is string => {
    if (!isRelativePath(value)) {
        return false;
    }

    const url = new URL(value, shareLaunchOrigin);

    return (
        url.origin === shareLaunchOrigin &&
        (appPaths.some((path) => path === url.pathname) || tagPath.test(url.pathname))
    );
};

const loginRedirectTarget = (value: unknown): string | null =>
    isLoginRedirect(value) ? ensureShareConfirmation(value) : null;

export { loginRedirectTarget };
