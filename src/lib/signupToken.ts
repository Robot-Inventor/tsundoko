import { createHmac, timingSafeEqual } from "node:crypto";
import { millisecondsPerSecond, secondsPerMinute } from "./durations";
import type { Context } from "hono";
import { env } from "../env";
import { localeSchema } from "./locale";
import { parse as parseCookie } from "hono/utils/cookie";
import { setCookie } from "hono/cookie";
import { type } from "arktype";

const signupCookieName = "signup-context";
const tokenTtlMinutes = 2;
const signupTokenTtlSeconds = tokenTtlMinutes * secondsPerMinute;
const tokenTtlMs = signupTokenTtlSeconds * millisecondsPerSecond;

const tokenPayload = type({
    email: "string >= 1",
    expiresAt: "number",
    locale: localeSchema,
    name: "string >= 1"
});

type SignupInfo = Omit<typeof tokenPayload.infer, "expiresAt">;

const decodeTokenPayload = type("string")
    .pipe((encoded) => Buffer.from(encoded, "base64url").toString("utf8"))
    .to("string.json.parse")
    .to(tokenPayload);

const sign = (payload: string): string =>
    createHmac("sha256", env.BETTER_AUTH_SECRET).update(payload).digest("base64url");

const createSignupToken = ({ email, locale, name }: SignupInfo): string => {
    const payload = Buffer.from(
        JSON.stringify({
            email,
            expiresAt: Date.now() + tokenTtlMs,
            locale,
            name
        })
    ).toString("base64url");

    return `${payload}.${sign(payload)}`;
};

const setSignupCookie = (context: Context, token: string, secure: boolean): void => {
    setCookie(context, signupCookieName, token, {
        httpOnly: true,
        maxAge: signupTokenTtlSeconds,
        path: "/",
        sameSite: "Lax",
        secure
    });
};

const readSignupToken = (token: string): SignupInfo | null => {
    const [payload, signature] = token.split(".");

    if (!payload || !signature) {
        return null;
    }

    const expected = Buffer.from(sign(payload));
    const actual = Buffer.from(signature);

    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
        return null;
    }

    const parsed = decodeTokenPayload(payload);

    if (parsed instanceof type.errors || parsed.expiresAt <= Date.now()) {
        return null;
    }

    return {
        email: parsed.email,
        locale: parsed.locale,
        name: parsed.name
    };
};

const readSignupTokenFromRequest = (request: Request | undefined): SignupInfo | null => {
    const cookie = request?.headers.get("cookie") ?? "";
    const token = parseCookie(cookie, signupCookieName)[signupCookieName];

    return token ? readSignupToken(token) : null;
};

export {
    createSignupToken,
    localeSchema,
    readSignupToken,
    readSignupTokenFromRequest,
    setSignupCookie,
    signupCookieName,
    signupTokenTtlSeconds,
    type SignupInfo
};
