import {
    type SharedContent,
    ensureShareConfirmation,
    extractSharedUrls,
    isInternalShare,
    isSharePath,
    isTrustedShareLaunch,
    requiresShareConfirmation,
    takeTrustedShareLaunch
} from "./share";
import { afterEach, expect, it, vi } from "vitest";

const hrefs = (content: SharedContent): string[] => extractSharedUrls(content).map((url) => url.href);

const articleUrl = "https://example.com/article";
const sampleA = "https://example.com/a";
const sampleB = "https://example.com/b";
const wikipediaUrl = "https://en.wikipedia.org/wiki/Tsundoku_(disambiguation)";
const xUrl = "https://x.com/user/status/1";

const xTitle = 'User on X: "ワールドリンク https://t.co/a #tag https://t.co/b" / X';
const androidText = "1. https://example.com/a\n2. https://example.com/b";
const nonAsciiUrl = "https://ja.wikipedia.org/wiki/日本語";
const nonAsciiEncoded = "https://ja.wikipedia.org/wiki/%E6%97%A5%E6%9C%AC%E8%AA%9E";

const { site: absentSite }: { site?: string } = {};

afterEach(() => vi.unstubAllGlobals());

it.each([
    ["/share", true],
    ["/Share/", true],
    ["/share///", true],
    ["/%73hare", true],
    ["/share%2f", true],
    ["/archive", false],
    ["/share%", false]
] as const)("recognises share path %s regardless of case, slashes, and percent-encoding", (path, expected) => {
    expect(isSharePath(path), path).toBe(expected);
});

it.each([
    ["/share", "none", true],
    ["/%73hare", "none", true],
    ["/share", "same-origin", false],
    ["/share", "same-site", false],
    ["/share", "cross-site", false],
    ["/share", absentSite, false],
    ["/share", "", false],
    ["/archive", "none", false]
] as const)("trusts only a browser-initiated launch of %s from %s", (path, site, expected) => {
    expect(isTrustedShareLaunch(path, site), `${path} ${site ?? ""}`).toBe(expected);
});

it.each([
    ["/share?url=https%3A%2F%2Fexample.com%2Fa", "/share?url=https%3A%2F%2Fexample.com%2Fa&confirm=1"],
    ["/share?text=hello", "/share?text=hello&confirm=1"]
] as const)("marks shared content for confirmation: %s", (href, expected) => {
    expect(ensureShareConfirmation(href), href).toBe(expected);
});

it.each([
    "/share",
    "/share?confirm=1&url=https%3A%2F%2Fexample.com",
    "/archive?url=https%3A%2F%2Fexample.com",
    "https://evil.example/share?url=x"
] as const)("leaves bare share targets and other pages untouched: %s", (href) => {
    expect(ensureShareConfirmation(href), href).toBe(href);
});

it("auto-adds only an unmarked trusted launch", () => {
    expect(requiresShareConfirmation({}, true)).toBe(false);
    expect(requiresShareConfirmation({ confirm: "0" }, true)).toBe(false);
    expect(requiresShareConfirmation({}, false)).toBe(true);
    expect(requiresShareConfirmation({ confirm: "1" }, true)).toBe(true);
    expect(requiresShareConfirmation({ confirm: "1" }, false)).toBe(true);
});

it("trusts the server-issued launch marker only once", () => {
    let present = true;
    let selector = "";
    const meta = {
        remove: (): void => {
            present = false;
        }
    } as const;

    vi.stubGlobal("document", {
        querySelector: (candidate: string): { remove: () => void } | null => {
            selector = candidate;

            return present ? meta : null;
        }
    });

    expect(takeTrustedShareLaunch()).toBe(true);
    expect(selector).toBe('meta[name="tsundoko-share-launch"][content="trusted"]');
    expect(takeTrustedShareLaunch()).toBe(false);
});

it("does not trust a document without the server-issued marker", () => {
    vi.stubGlobal("document", { querySelector: (): null => null });

    expect(takeTrustedShareLaunch()).toBe(false);
});

it("trusts only the marker the router writes", () => {
    expect(isInternalShare({ internalShare: true })).toBe(true);
});

it("does not trust a truthy value or another key", () => {
    expect(isInternalShare({ internalShare: "yes" })).toBe(false);
    expect(isInternalShare({ confirm: "1" })).toBe(false);
    expect(isInternalShare(null)).toBe(false);
});

it.each([
    ["url beats text", ["https://example.com/mentioned", articleUrl, ""], [articleUrl]],
    ["text beats title", [xUrl, "", xTitle], [xUrl]],
    ["collects Android items", [androidText, "", "First item"], [sampleA, sampleB]],
    ["uses url parameter", ["", articleUrl, "Example"], [articleUrl]],
    ["falls back to title", ["", "", "https://example.com/titled"], ["https://example.com/titled"]]
] as const)("extractSharedUrls %s", (_name, [text, url, title], expected) => {
    expect(hrefs({ text, title, url })).toEqual(expected);
});

it.each([
    ["finds URL in text", "Example https://example.com/article を共有", [articleUrl]],
    ["collects every URL", `${sampleA} ${sampleB}`, [sampleA, sampleB]],
    ["de-duplicates URLs", `${sampleA} ${sampleA}`, [sampleA]],
    ["drops surrounding punctuation", "See https://example.com/a.", [sampleA]],
    ["drops markdown closing paren", "[記事](https://example.com/article) を共有", [articleUrl]],
    ["drops unmatched closing paren", "(https://example.com)", ["https://example.com/"]],
    ["keeps URL parentheses", wikipediaUrl, [wikipediaUrl]],
    ["stops at Japanese prose", "https://example.comを見て", ["https://example.com/"]],
    ["keeps non-ASCII path", nonAsciiUrl, [nonAsciiEncoded]],
    ["keeps IDN", "https://例え.jp/記事", ["https://xn--r8jz45g.jp/%E8%A8%98%E4%BA%8B"]],
    ["accepts uppercase scheme", "HTTPS://EXAMPLE.COM/PATH", ["https://example.com/PATH"]],
    ["returns nothing without URL", "リンクのないテキスト", []],
    ["ignores non-HTTP URLs", "ftp://example.com/file", []]
] as const)("extractSharedUrls %s", (_name, text, expected) => {
    expect(hrefs({ text })).toEqual(expected);
});
