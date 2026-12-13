import { type SecurityEnv, responseHeaders } from "./responseHeaders";
import { describe, expect, it, vi } from "vitest";
import { serveAppHtml, serveShareGate } from "./spaStatic";
import { Hono } from "hono";
import { httpStatus } from "./lib/httpStatus";

vi.mock("@hono/bun", () => ({
    serveStatic: () => (): Response => new Response(null)
}));

vi.mock("node:fs/promises", () => ({
    readFile: (): Promise<string> => Promise.resolve('<html><head data-test="head"></head><body></body></html>')
}));

const trustedShareMeta = '<meta name="tsundoko-share-launch" content="trusted" />';

const buildApp = (): Hono<SecurityEnv> =>
    new Hono<SecurityEnv>().use("*", responseHeaders).use("*", serveShareGate).get("*", serveAppHtml);

const nonceFrom = (response: Response): string => {
    const policy = response.headers.get("content-security-policy") ?? "";

    return /'nonce-(?<nonce>[^']+)'/u.exec(policy)?.groups?.nonce ?? "";
};

const requestShare = async (path: string, site?: string): Promise<Response> =>
    await buildApp().request(`http://localhost${path}`, {
        headers: site
            ? {
                  "sec-fetch-site": site
              }
            : {}
    });

describe("serveAppHtml", () => {
    it("embeds the policy nonce in the document", async () => {
        const response = await buildApp().request("http://localhost/tags/typescript");
        const nonce = nonceFrom(response);

        expect(nonce).not.toBe("");
        expect(await response.text()).toContain(`<meta name="csp-nonce" content="${nonce}" />`);
    });
});

describe("serveShareGate", () => {
    it("marks a browser-initiated share launch as trusted", async () => {
        const response = await requestShare("/share?url=https%3A%2F%2Fexample.com", "none");

        expect(response.status).toBe(httpStatus.ok);
        expect(await response.text()).toContain(trustedShareMeta);
        expect(response.headers.get("vary")).toContain("Sec-Fetch-Site");
    });

    it("marks an encoded share path launched by the browser as trusted", async () => {
        const response = await requestShare("/%73hare?url=https%3A%2F%2Fexample.com", "none");

        expect(response.status).toBe(httpStatus.ok);
        expect(await response.text()).toContain(trustedShareMeta);
    });

    it.each([
        ["cross-site", "/share?url=https%3A%2F%2Fexample.com"],
        ["same-site", "/share?url=https%3A%2F%2Fexample.com"],
        ["same-origin", "/share?url=https%3A%2F%2Fexample.com"],
        ["cross-site", "/%73hare?url=https%3A%2F%2Fexample.com"],
        ["cross-site", "/SHARE/?url=https%3A%2F%2Fexample.com"]
    ])("redirects a %s navigation to the share page for confirmation", async (site, path) => {
        const response = await requestShare(path, site);

        expect(response.status).toBe(httpStatus.found);
        expect(response.headers.get("location")).toContain("confirm=1");
        expect(response.headers.get("vary")).toContain("Sec-Fetch-Site");
    });

    it("redirects a navigation without Fetch Metadata to the share page for confirmation", async () => {
        const response = await requestShare("/share?url=https%3A%2F%2Fexample.com");

        expect(response.status).toBe(httpStatus.found);
        expect(response.headers.get("location")).toContain("confirm=1");
    });

    it("never marks a confirmed share URL as trusted", async () => {
        const response = await requestShare("/share?url=https%3A%2F%2Fexample.com&confirm=1", "none");

        expect(response.status).toBe(httpStatus.ok);
        expect(await response.text()).not.toContain(trustedShareMeta);
    });

    it("does not mark other pages as trusted share launches", async () => {
        const response = await requestShare("/login?redirect=/share%3Furl%3Dx", "none");

        expect(response.status).toBe(httpStatus.ok);
        expect(await response.text()).not.toContain(trustedShareMeta);
    });
});
