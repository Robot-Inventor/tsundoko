import { type SecurityEnv, responseHeaders } from "./responseHeaders";
import { type StartHandler, serveShareGate, serveStartApp } from "./appServer";
import { expect, it, vi } from "vitest";
import { Hono } from "hono";
import { httpStatus } from "./lib/http";

vi.mock("@hono/bun", () => ({
    serveStatic: (): (() => Response) => () => new Response(null)
}));

const sharePath = "/share?url=https%3A%2F%2Fexample.com";

const startHandler: StartHandler = {
    fetch: (request, { context }) => {
        const url = new URL(request.url);
        const meta = `<meta property="csp-nonce" content="${context.nonce}" />${
            context.trustedShareLaunch ? '<meta name="tsundoko-share-launch" content="trusted" />' : ""
        }`;

        return new Response(`<html><head>${meta}</head><body>${url.pathname}</body></html>`, {
            headers: {
                "content-type": "text/html; charset=utf-8"
            }
        });
    }
};

const buildApp = (): Hono<SecurityEnv> =>
    new Hono<SecurityEnv>().use("*", responseHeaders).use("*", serveShareGate).get("*", serveStartApp(startHandler));

const requestShare = async (path: string, site?: string): Promise<Response> =>
    buildApp().request(`http://localhost${path}`, { headers: site ? [["sec-fetch-site", site]] : [] });

it("passes the policy nonce to the start handler and disables caching", async () => {
    const response = await buildApp().request("http://localhost/tags/typescript");
    const policy = response.headers.get("content-security-policy") ?? "";
    const nonce = /'nonce-(?<nonce>[^']+)'/u.exec(policy)?.groups?.nonce ?? "";

    expect(nonce).not.toBe("");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).toContain(`<meta property="csp-nonce" content="${nonce}" />`);
});

it("marks a browser-initiated share launch as trusted", async () => {
    const response = await requestShare(sharePath, "none");

    expect(response.status).toBe(httpStatus.ok);
    expect(await response.text()).toContain('<meta name="tsundoko-share-launch" content="trusted" />');
    expect(response.headers.get("vary")).toContain("Sec-Fetch-Site");
});

it("marks an encoded share path launched by the browser as trusted", async () => {
    const response = await requestShare("/%73hare?url=https%3A%2F%2Fexample.com", "none");

    expect(response.status).toBe(httpStatus.ok);
    expect(await response.text()).toContain('<meta name="tsundoko-share-launch" content="trusted" />');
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
    expect(await response.text()).not.toContain('name="tsundoko-share-launch"');
});
