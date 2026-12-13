import {
    type SharedContent,
    ensureShareConfirmation,
    extractSharedUrls,
    isInternalShare,
    isSharePath,
    isTrustedShareLaunch,
    requiresShareConfirmation,
    takeTrustedShareLaunch
} from "./shareTarget";
import { afterEach, describe, expect, it, vi } from "vitest";

const hrefs = (content: SharedContent): string[] => extractSharedUrls(content).map((url) => url.href);

describe("share gate", () => {
    const { site: absentSite }: { site?: string } = {};

    it("recognises the share path regardless of case, trailing slashes, and percent-encoding", () => {
        expect(isSharePath("/share")).toBe(true);
        expect(isSharePath("/Share/")).toBe(true);
        expect(isSharePath("/share///")).toBe(true);
        expect(isSharePath("/%73hare")).toBe(true);
        expect(isSharePath("/share%2f")).toBe(true);
        expect(isSharePath("/archive")).toBe(false);
        expect(isSharePath("/share%")).toBe(false);
    });

    it("trusts only a browser-initiated launch of the share page", () => {
        expect(isTrustedShareLaunch("/share", "none")).toBe(true);
        expect(isTrustedShareLaunch("/%73hare", "none")).toBe(true);
        expect(isTrustedShareLaunch("/share", "same-origin")).toBe(false);
        expect(isTrustedShareLaunch("/share", "same-site")).toBe(false);
        expect(isTrustedShareLaunch("/share", "cross-site")).toBe(false);
        expect(isTrustedShareLaunch("/share", absentSite)).toBe(false);
        expect(isTrustedShareLaunch("/share", "")).toBe(false);
        expect(isTrustedShareLaunch("/archive", "none")).toBe(false);
    });
});

describe("ensureShareConfirmation", () => {
    it("marks shared content so the post-login navigation still asks", () => {
        expect(ensureShareConfirmation("/share?url=https%3A%2F%2Fexample.com%2Fa")).toBe(
            "/share?url=https%3A%2F%2Fexample.com%2Fa&confirm=1"
        );

        expect(ensureShareConfirmation("/share?text=hello")).toBe("/share?text=hello&confirm=1");
    });

    it("leaves bare share targets and other pages untouched", () => {
        expect(ensureShareConfirmation("/share")).toBe("/share");
        expect(ensureShareConfirmation("/share?confirm=1&url=https%3A%2F%2Fexample.com")).toBe(
            "/share?confirm=1&url=https%3A%2F%2Fexample.com"
        );

        expect(ensureShareConfirmation("/archive?url=https%3A%2F%2Fexample.com")).toBe(
            "/archive?url=https%3A%2F%2Fexample.com"
        );

        expect(ensureShareConfirmation("https://evil.example/share?url=x")).toBe("https://evil.example/share?url=x");
    });
});

describe("requiresShareConfirmation", () => {
    it("auto-adds only an unmarked trusted launch", () => {
        expect(requiresShareConfirmation({}, true)).toBe(false);
        expect(requiresShareConfirmation({ confirm: "0" }, true)).toBe(false);
        expect(requiresShareConfirmation({}, false)).toBe(true);
        expect(requiresShareConfirmation({ confirm: "1" }, true)).toBe(true);
        expect(requiresShareConfirmation({ confirm: "1" }, false)).toBe(true);
    });
});

describe("takeTrustedShareLaunch", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("trusts the server-issued launch marker only once", () => {
        let present = true;
        let selector = "";

        vi.stubGlobal("document", {
            querySelector: (candidate: string): { remove: () => void } | null => {
                selector = candidate;

                return present
                    ? {
                          remove: (): void => {
                              present = false;
                          }
                      }
                    : null;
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
});

describe("isInternalShare", () => {
    it("trusts only the marker the router writes", () => {
        expect(isInternalShare({ internalShare: true })).toBe(true);
    });

    it("does not trust a truthy value or another key", () => {
        expect(isInternalShare({ internalShare: "yes" })).toBe(false);
        expect(isInternalShare({ confirm: "1" })).toBe(false);
        expect(isInternalShare(null)).toBe(false);
    });
});

describe("extractSharedUrls parameter priority", () => {
    it("keeps the URL parameter's link instead of links in the text", () => {
        expect(
            hrefs({
                text: "https://example.com/mentioned",
                url: "https://example.com/article"
            })
        ).toEqual(["https://example.com/article"]);
    });

    it("ignores page title links when the text carries the shared URL", () => {
        expect(
            hrefs({
                text: "https://x.com/user/status/1",
                title: 'User on X: "ワールドリンク https://t.co/a #tag https://t.co/b" / X'
            })
        ).toEqual(["https://x.com/user/status/1"]);
    });

    it("collects the URLs of several items shared from the Android share sheet", () => {
        expect(
            hrefs({
                text: "1. https://example.com/a\n2. https://example.com/b",
                title: "First item"
            })
        ).toEqual(["https://example.com/a", "https://example.com/b"]);
    });
});

describe("extractSharedUrls", () => {
    it("uses the url parameter", () => {
        expect(hrefs({ title: "Example", url: "https://example.com/article" })).toEqual([
            "https://example.com/article"
        ]);
    });

    it("finds the URL in the text, as Android share sheets provide it", () => {
        expect(hrefs({ text: "Example https://example.com/article を共有" })).toEqual(["https://example.com/article"]);
    });

    it("collects every URL in the shared text", () => {
        expect(hrefs({ text: "https://example.com/a https://example.com/b" })).toEqual([
            "https://example.com/a",
            "https://example.com/b"
        ]);
    });

    it("keeps one copy of a URL that appears twice in one parameter", () => {
        expect(hrefs({ text: "https://example.com/a https://example.com/a" })).toEqual(["https://example.com/a"]);
    });

    it("drops the punctuation around a URL", () => {
        expect(hrefs({ text: "See https://example.com/a." })).toEqual(["https://example.com/a"]);
    });

    it("drops an unmatched closing parenthesis around a URL", () => {
        expect(hrefs({ text: "[記事](https://example.com/article) を共有" })).toEqual(["https://example.com/article"]);

        expect(hrefs({ text: "(https://example.com)" })).toEqual(["https://example.com/"]);
    });

    it("keeps parentheses that belong to the URL", () => {
        expect(hrefs({ text: "https://en.wikipedia.org/wiki/Tsundoku_(disambiguation)" })).toEqual([
            "https://en.wikipedia.org/wiki/Tsundoku_(disambiguation)"
        ]);
    });

    it("stops at Japanese prose that touches the URL", () => {
        expect(hrefs({ text: "https://example.comを見て" })).toEqual(["https://example.com/"]);
    });

    it("keeps a non-ASCII path", () => {
        expect(hrefs({ text: "https://ja.wikipedia.org/wiki/日本語" })).toEqual([
            "https://ja.wikipedia.org/wiki/%E6%97%A5%E6%9C%AC%E8%AA%9E"
        ]);
    });

    it("keeps an internationalized domain name", () => {
        expect(hrefs({ text: "https://例え.jp/記事" })).toEqual(["https://xn--r8jz45g.jp/%E8%A8%98%E4%BA%8B"]);
    });

    it("accepts an uppercase scheme", () => {
        expect(hrefs({ text: "HTTPS://EXAMPLE.COM/PATH" })).toEqual(["https://example.com/PATH"]);
    });

    it("falls back to the title", () => {
        expect(hrefs({ title: "https://example.com/titled" })).toEqual(["https://example.com/titled"]);
    });

    it("returns nothing when no URL is shared", () => {
        expect(hrefs({ text: "リンクのないテキスト" })).toEqual([]);
    });

    it("ignores URLs that are not HTTP", () => {
        expect(hrefs({ text: "ftp://example.com/file" })).toEqual([]);
    });
});
