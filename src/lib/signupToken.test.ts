import { expect, it, vi } from "vitest";

const firstIndex = 0;
const oneCharacter = 1;
const oneMinuteMs = 60_000;
const threeMinutesMs = 180_000;
const sixMinutesMs = 360_000;

const signUp = {
    email: "a@example.com",
    locale: "en",
    name: "A"
} as const;

process.env.BETTER_AUTH_SECRET = "test-secret-at-least-thirty-two-characters";
process.env.BETTER_AUTH_URL = "http://localhost:3300";
process.env.DATABASE_URL = "postgresql://user:password@127.0.0.1:5432/test";
vi.resetModules();

const { createSignUpToken, readSignUpToken, readSignUpTokenFromRequest, signUpCookieName } =
    await import("./signUpToken");

const token = createSignUpToken(signUp);

it("rejects a tampered token", () => {
    const [payload, signature] = token.split(".");
    if (!payload || !signature) {
        throw new Error("トークンの形式が不正です。");
    }

    const first = signature.slice(firstIndex, oneCharacter);
    const tampered = `${payload}.${first === "a" ? "b" : "a"}${signature.slice(oneCharacter)}`;

    expect(readSignUpToken(tampered)).toBeNull();
});

it("rejects an expired token", () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + sixMinutesMs);

    expect(readSignUpToken(token)).toBeNull();

    vi.useRealTimers();
});

it("accepts a valid token", () => {
    expect(readSignUpToken(token)).toStrictEqual(signUp);
});

it("expires within three minutes", () => {
    const now = Date.now();

    vi.useFakeTimers();
    vi.setSystemTime(now + oneMinuteMs);

    expect(readSignUpToken(token)).not.toBeNull();

    vi.setSystemTime(now + threeMinutesMs);

    expect(readSignUpToken(token)).toBeNull();

    vi.useRealTimers();
});

it("reads the token from the cookie and never from the query string", () => {
    const requestWithCookie = (name: string): Request =>
        new Request("https://example.com", {
            headers: {
                cookie: `${name}=${token}`
            }
        });

    expect(readSignUpTokenFromRequest(requestWithCookie(signUpCookieName))).toStrictEqual(signUp);
    expect(readSignUpTokenFromRequest(new Request("https://example.com"))).toBeNull();
    expect(readSignUpTokenFromRequest(new Request(`https://example.com?context=${token}`))).toBeNull();
    expect(readSignUpTokenFromRequest(requestWithCookie("other"))).toBeNull();
});
