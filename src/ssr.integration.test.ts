import { beforeAll, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { httpStatus } from "./lib/http";
import { setupTestDatabase } from "./db/testDatabase";

const userId = "ssr-user";
const sessionToken = "ssr-session-token";
const nonce = "ssr-nonce";
const secret = "test-secret-at-least-thirty-two-characters";
const expiryMilliseconds = 604_800_000;
const redirectMinStatus = 300;
const redirectMaxStatus = 400;
const noScripts = 0;
const requestTimeoutMs = 15_000;

const database = setupTestDatabase([userId]);

let renderPage: (path: string, headers?: Record<string, string>) => Promise<Response> = () =>
    Promise.reject(new Error("Renderer is not initialized."));

let signedInCookie = "";
let bookmarkId = "";

beforeAll(async () => {
    process.env.ENABLE_SIGNUP = "true";

    const { session, user } = await import("./db/auth-schema");

    await database().update(user).set({ locale: "ja" }).where(eq(user.id, userId));
    await database()
        .insert(session)
        .values({
            expiresAt: new Date(Date.now() + expiryMilliseconds),
            id: "ssr-session",
            ipAddress: "203.0.113.10",
            token: sessionToken,
            updatedAt: new Date(),
            userAgent: "vitest",
            userId
        });

    const { bookmarks } = await import("./db/schema");
    const { saveTestBookmark } = await import("./db/bookmarkFixture");
    const saved = await saveTestBookmark(userId, "ssr", ["ssr-tag"]);

    bookmarkId = saved.id;
    await database()
        .update(bookmarks)
        .set({ content: "# Heading\n\nReader body text." })
        .where(eq(bookmarks.id, bookmarkId));

    const [{ makeSignature }, server] = await Promise.all([import("better-auth/crypto"), import("./startEntry")]);
    const signature = await makeSignature(sessionToken, secret);
    const cookie = `better-auth.session_token=${sessionToken}.${signature}`;

    renderPage = async (path: string, headers: Record<string, string> = {}): Promise<Response> =>
        server.default.fetch(
            new Request(`http://localhost:3300${path}`, {
                headers: {
                    accept: "text/html",
                    ...headers
                }
            }),
            {
                context: {
                    nonce
                }
            }
        );

    signedInCookie = cookie;
});

it(
    "redirects an unauthenticated protected page to sign in",
    async () => {
        const response = await renderPage("/");
        const location = response.headers.get("location") ?? "";

        expect(response.status).toBeGreaterThanOrEqual(redirectMinStatus);
        expect(response.status).toBeLessThan(redirectMaxStatus);
        expect(location).toContain("/signin");
    },
    requestTimeoutMs
);

it("renders the sign-in page translated from the request locale", async () => {
    const response = await renderPage("/signin", { "accept-language": "ja-JP,ja;q=0.9" });

    const html = await response.text();

    expect(response.status).toBe(httpStatus.ok);
    expect(html).toContain('<html lang="ja"');
    expect(html).toContain("<title>ログイン | Tsundoko</title>");
    expect(html).toContain("パスキーでログインします。");
});

it("prefers the locale cookie over the accept-language header", async () => {
    const response = await renderPage("/signin", {
        "accept-language": "en-US,en;q=0.9",
        cookie: "locale=ja"
    });

    const html = await response.text();

    expect(html).toContain('<html lang="ja"');
    expect(html).toContain("<title>ログイン | Tsundoko</title>");
});

it("renders signed-in data with the account locale and nonce-tagged scripts", async () => {
    const response = await renderPage("/", {
        "accept-language": "en-US,en;q=0.9",
        cookie: signedInCookie
    });

    const html = await response.text();
    const scripts = [...html.matchAll(/<script\b(?<attributes>[^>]*)>/gu)] as const;

    expect(response.status).toBe(httpStatus.ok);
    expect(html).toContain('<html lang="ja"');
    expect(html).toContain("<title>ホーム | Tsundoko</title>");
    expect(html).toContain("https://example.com/ssr");
    expect(html).toContain("ssr-tag");
    expect(html).toContain(`<meta property="csp-nonce" content="${nonce}"/>`);
    expect(scripts.length).toBeGreaterThan(noScripts);
    expect(scripts.every((match) => match.groups?.attributes.includes(`nonce="${nonce}"`))).toBe(true);
});

it("returns 404 for an unknown page", async () => {
    const response = await renderPage("/missing-page", { "accept-language": "en-US,en;q=0.9" });

    const html = await response.text();

    expect(response.status).toBe(httpStatus.notFound);
    expect(html).toContain("<title>Page not found | Tsundoko</title>");
    expect(html).toContain("Page not found");
});

it("keeps the shared URL in the sign-in redirect and sign-up link", async () => {
    const response = await renderPage("/share?url=https%3A%2F%2Fexample.com", {
        "sec-fetch-site": "none"
    });

    const location = response.headers.get("location") ?? "";

    expect(location).toContain("/signin?redirect=");
    expect(location).toContain("https%253A%252F%252Fexample.com");

    let signInUrl = new URL(location, "http://localhost:3300");
    let signInResponse = await renderPage(`${signInUrl.pathname}${signInUrl.search}`, {
        "accept-language": "en-US,en;q=0.9"
    });

    while (signInResponse.status >= redirectMinStatus && signInResponse.status < redirectMaxStatus) {
        signInUrl = new URL(signInResponse.headers.get("location") ?? "/", "http://localhost:3300");
        // oxlint-disable-next-line no-await-in-loop -- Follow the search validation redirect one step at a time.
        signInResponse = await renderPage(`${signInUrl.pathname}${signInUrl.search}`, {
            "accept-language": "en-US,en;q=0.9"
        });
    }

    const html = await signInResponse.text();

    expect(html).toContain("/signup?redirect=");
});

it("returns 404 for a missing reader article", async () => {
    const response = await renderPage("/reader/00000000-0000-4000-8000-000000000000", {
        cookie: signedInCookie
    });

    const html = await response.text();

    expect(response.status).toBe(httpStatus.notFound);
    expect(html).toContain("<title>ページが見つかりません | Tsundoko</title>");
});

it("renders reader article content on the server", async () => {
    const response = await renderPage(`/reader/${bookmarkId}`, { cookie: signedInCookie });

    const html = await response.text();

    expect(response.status).toBe(httpStatus.ok);
    expect(html).toContain("Reader body text.");
});

it(
    "renders the remaining signed-in pages",
    async () => {
        const headers = {
            "accept-language": "en-US,en;q=0.9",
            cookie: signedInCookie
        } as const;

        const pages = [
            ["/archive", "<title>アーカイブ | Tsundoko</title>"],
            ["/tags/ssr-tag", "<title>タグ | Tsundoko</title>"],
            ["/settings", "<title>設定 | Tsundoko</title>"],
            [`/reader/${bookmarkId}`, "<title>リーダー | Tsundoko</title>"],
            ["/share", "<title>ブックマークを追加 | Tsundoko</title>"]
        ] as const;

        for (const [path, title] of pages) {
            // oxlint-disable-next-line no-await-in-loop -- The page responses are checked independently in sequence.
            const response = await renderPage(path, headers);
            // oxlint-disable-next-line no-await-in-loop -- Reading the body settles each response before the next request.
            const html = await response.text();

            expect(response.status).toBe(httpStatus.ok);
            expect(html).toContain(title);
        }
    },
    requestTimeoutMs
);
