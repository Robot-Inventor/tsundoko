import { type SecurityEnv, responseHeaders } from "./responseHeaders";
import { expect, it, vi } from "vitest";
import { serveAppHtml, serveShareGate } from "./spaStatic";
import { Hono } from "hono";
import { httpStatus } from "./lib/http";

vi.mock("@hono/bun", () => ({
    serveStatic: (): (() => Response) => () => new Response(null)
}));

vi.mock("node:fs/promises", () => ({
    readFile: (): Promise<string> => Promise.resolve('<html><head data-test="head"></head><body></body></html>')
}));

const trustedShareMeta = '<meta name="tsundoko-share-launch" content="trusted" />';
const sharePath = "/share?url=https%3A%2F%2Fexample.com";

const buildApp = (): Hono<SecurityEnv> =>
    new Hono<SecurityEnv>().use("*", responseHeaders).use("*", serveShareGate).get("*", serveAppHtml);

const requestShare = async (path: string, site?: string): Promise<Response> =>
    buildApp().request(`http://localhost${path}`, { headers: site ? [["sec-fetch-site", site]] : [] });

it("embeds the policy nonce in the document", async () => {
    const response = await buildApp().request("http://localhost/tags/typescript");
    const policy = response.headers.get("content-security-policy") ?? "";
    const nonce = /'nonce-(?<nonce>[^']+)'/u.exec(policy)?.groups?.nonce ?? "";

    expect(nonce).not.toBe("");
    expect(await response.text()).toContain(`<meta name="csp-nonce" content="${nonce}" />`);
});

it("marks a browser-initiated share launch as trusted", async () => {
    const response = await requestShare(sharePath, "none");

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
    ["cross-site", sharePath],
    ["same-site", sharePath],
    ["same-origin", sharePath],
    ["cross-site", "/%73hare?url=https%3A%2F%2Fexample.com"],
    ["cross-site", "/SHARE/?url=https%3A%2F%2Fexample.com"]
])("redirects a %s navigation to the share page for confirmation", async (site, path) => {
    const response = await requestShare(path, site);

    expect(response.status).toBe(httpStatus.found);
    expect(response.headers.get("location")).toContain("confirm=1");
    expect(response.headers.get("vary")).toContain("Sec-Fetch-Site");
});

it("redirects a navigation without Fetch Metadata to the share page for confirmation", async () => {
    const response = await requestShare(sharePath);

    expect(response.status).toBe(httpStatus.found);
    expect(response.headers.get("location")).toContain("confirm=1");
});

it.each([
    ["never marks a confirmed share URL as trusted", `${sharePath}&confirm=1`],
    ["does not mark other pages as trusted share launches", "/signin?redirect=/share%3Furl%3Dx"]
])("%s", async (_description, path) => {
    const response = await requestShare(path, "none");

    expect(response.status).toBe(httpStatus.ok);
    expect(await response.text()).not.toContain(trustedShareMeta);
});
