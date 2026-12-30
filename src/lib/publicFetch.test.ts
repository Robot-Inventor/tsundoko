import { afterEach, expect, it, vi } from "vitest";
import { publicFetch } from "./publicFetch";

const resolvedAddress = "93.184.216.34";
const ipv4Family = 4;
const okStatus = 200;
const redirectStatus = 302;
const initialRequestPlusOneRedirect = 2;
const initialRequestPlusAllRedirects = 6;

const resolveTo = (addresses: string[]) => (): Promise<Array<{ address: string; family: number }>> =>
    Promise.resolve(addresses.map((address) => ({ address, family: ipv4Family })));

const resolvePublic = resolveTo([resolvedAddress]);

const redirectResponse = (location: string): Response =>
    new Response(null, { headers: new Headers({ location }), status: redirectStatus });

const okResponse = (): Response => new Response("ok", { status: okStatus });

const urlFromCall = (call: readonly unknown[]): URL => {
    const [target] = call;
    if (!(target instanceof URL)) throw new Error("fetch did not receive a URL");

    return target;
};

afterEach(() => vi.unstubAllGlobals());

it("dials the validated address while keeping the original host", async () => {
    const fetchMock = vi.fn((_input: string | URL | Request, _init?: RequestInit) => Promise.resolve(okResponse()));

    vi.stubGlobal("fetch", fetchMock);

    const { url } = await publicFetch(
        new URL("https://example.com/path"),
        { headers: new Headers({ accept: "text/html" }) },
        resolvePublic
    );

    const [call] = fetchMock.mock.calls;
    const [, options] = call;

    expect(urlFromCall(call).href).toBe(`https://${resolvedAddress}/path`);
    expect(new Headers(options?.headers).get("host")).toBe("example.com");
    expect(options).toMatchObject({
        proxy: false,
        redirect: "manual",
        tls: {
            serverName: "example.com"
        }
    });

    expect(url.href).toBe("https://example.com/path");
});

it("rejects a hostname when any resolved address is private", async () => {
    const fetchMock = vi.fn(() => Promise.resolve(okResponse()));

    vi.stubGlobal("fetch", fetchMock);

    await expect(
        publicFetch(new URL("https://example.com/"), {}, resolveTo([resolvedAddress, "127.0.0.1"]))
    ).rejects.toThrow();

    expect(fetchMock).not.toHaveBeenCalled();
});

it("follows a redirect after re-validating the destination", async () => {
    const responses = [redirectResponse("https://example.net/next"), okResponse()];
    const fetchMock = vi.fn((_input: string | URL | Request, _init?: RequestInit) =>
        Promise.resolve(responses.shift() ?? okResponse())
    );

    vi.stubGlobal("fetch", fetchMock);

    const { response, url } = await publicFetch(new URL("https://example.com/"), {}, resolvePublic);

    expect(url.href).toBe("https://example.net/next");
    expect(response.status).toBe(okStatus);
    expect(fetchMock).toHaveBeenCalledTimes(initialRequestPlusOneRedirect);

    const [, redirectedCall] = fetchMock.mock.calls;
    const [, options] = redirectedCall;

    expect(urlFromCall(redirectedCall).hostname).toBe(resolvedAddress);
    expect(new Headers(options?.headers).get("host")).toBe("example.net");
});

it.each(["http://169.254.169.254/latest/meta-data", "file:///etc/passwd", "https://user:pass@example.net/"])(
    "refuses a redirect to %s without dialing it",
    async (location) => {
        const fetchMock = vi.fn(() => Promise.resolve(redirectResponse(location)));

        vi.stubGlobal("fetch", fetchMock);

        await expect(publicFetch(new URL("https://example.com/"), {}, resolvePublic)).rejects.toThrow();

        expect(fetchMock).toHaveBeenCalledOnce();
    }
);

it("stops following redirects at the hop limit", async () => {
    const fetchMock = vi.fn(() => Promise.resolve(redirectResponse("https://example.com/loop")));

    vi.stubGlobal("fetch", fetchMock);

    await expect(publicFetch(new URL("https://example.com/"), {}, resolvePublic)).rejects.toThrow();

    expect(fetchMock).toHaveBeenCalledTimes(initialRequestPlusAllRedirects);
});

it("uses Twitterbot only for X post hops in a redirect chain", async () => {
    const agents: Array<string | null> = [];
    const responses = [
        redirectResponse("https://x.com/jack/status/20"),
        redirectResponse("https://example.com/"),
        okResponse()
    ];

    vi.stubGlobal("fetch", (_input: URL, init: RequestInit) => {
        agents.push(new Headers(init.headers).get("user-agent"));

        return Promise.resolve(responses.shift());
    });

    await publicFetch(
        new URL("https://t.co/example"),
        {
            headers: {
                "user-agent": "tsundoko"
            }
        },
        resolvePublic
    );

    expect(agents).toEqual(["tsundoko", "Twitterbot/1.0", "tsundoko"]);
});
