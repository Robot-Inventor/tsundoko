import { expect, it, vi } from "vitest";
import { Hono } from "hono";

const noContent = 204;
const token = "payload.signature";

process.env.BETTER_AUTH_SECRET = "test-secret-at-least-thirty-two-characters";
process.env.BETTER_AUTH_URL = "http://localhost:3300";
process.env.DATABASE_URL = "postgresql://user:password@127.0.0.1:5432/test";
vi.resetModules();

const { setSignupCookie, signupCookieName, signupTokenTtlSeconds } = await import("./signupToken");

const cookieFor = async (secure: boolean): Promise<string | null> => {
    const app = new Hono().post("/", (context) => {
        setSignupCookie(context, token, secure);

        return context.body(null, noContent);
    });

    return (await app.request("/", { method: "POST" })).headers.get("set-cookie");
};

it("keeps the token out of JavaScript and limits its lifetime", async () => {
    const cookie = await cookieFor(false);

    for (const fragment of [
        `${signupCookieName}=${token}`,
        "HttpOnly",
        `Max-Age=${String(signupTokenTtlSeconds)}`,
        "Path=/",
        "SameSite=Lax"
    ]) {
        expect(cookie).toContain(fragment);
    }

    expect(cookie).not.toContain("Secure");
});

it("marks the cookie Secure when the public URL uses HTTPS", async () => {
    expect(await cookieFor(true)).toContain("Secure");
});
