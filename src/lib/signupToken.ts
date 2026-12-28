import { createHmac, timingSafeEqual } from "node:crypto";
import { millisecondsPerSecond, secondsPerMinute } from "./http";
import type { Context } from "hono";
import { env } from "../env";
import { localeSchema } from "./i18n";
import { parse as parseCookie } from "hono/utils/cookie";
import { setCookie } from "hono/cookie";
import { type } from "arktype";

const signUpCookieName = "sign-up-context";
const tokenTtlMinutes = 2;

const signUpTokenTtlSeconds = tokenTtlMinutes * secondsPerMinute;

const tokenPayload = type({
    email: "string >= 1",
    expiresAt: "number",
    locale: localeSchema,
    name: "string >= 1"
});

type SignUpInfo = Omit<typeof tokenPayload.infer, "expiresAt">;

const decodeTokenPayload = type("string")
    .pipe((encoded) => Buffer.from(encoded, "base64url").toString("utf8"))
    .to("string.json.parse")
    .to(tokenPayload);

const sign = (payload: string): string =>
    createHmac("sha256", env.BETTER_AUTH_SECRET).update(payload).digest("base64url");

const createSignUpToken = ({ email, locale, name }: SignUpInfo): string => {
    const payload = Buffer.from(
        JSON.stringify({
            email,
            expiresAt: Date.now() + signUpTokenTtlSeconds * millisecondsPerSecond,
            locale,
            name
        })
    ).toString("base64url");

    return `${payload}.${sign(payload)}`;
};

const setSignUpCookie = (context: Context, token: string, secure: boolean): void => {
    setCookie(context, signUpCookieName, token, {
        httpOnly: true,
        maxAge: signUpTokenTtlSeconds,
        path: "/",
        sameSite: "Lax",
        secure
    });
};

const readSignUpToken = (token: string): SignUpInfo | null => {
    const [payload, signature] = token.split(".");

    if (!payload || !signature) return null;

    const expected = Buffer.from(sign(payload));
    const actual = Buffer.from(signature);

    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;

    const parsed = decodeTokenPayload(payload);

    if (parsed instanceof type.errors || parsed.expiresAt <= Date.now()) return null;

    return {
        email: parsed.email,
        locale: parsed.locale,
        name: parsed.name
    };
};

const readSignUpTokenFromRequest = (request: Request | undefined): SignUpInfo | null => {
    const cookie = request?.headers.get("cookie") ?? "";
    const token = parseCookie(cookie, signUpCookieName)[signUpCookieName];

    return token ? readSignUpToken(token) : null;
};

export {
    createSignUpToken,
    localeSchema,
    readSignUpToken,
    readSignUpTokenFromRequest,
    setSignUpCookie,
    signUpCookieName,
    type SignUpInfo,
    signUpTokenTtlSeconds
};
