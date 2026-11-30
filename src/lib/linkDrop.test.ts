import { describe, expect, it } from "vitest";
import { isUrlDrag, urlsFromDrop, urlsFromPaste } from "./linkDrop";

const hrefs = (urls: URL[]): string[] => urls.map((url) => url.href);

describe("isUrlDrag", () => {
    it("accepts a dragged tab or link", () => {
        expect(isUrlDrag(["text/uri-list", "text/plain"])).toBe(true);
        expect(isUrlDrag(["text/plain"])).toBe(true);
    });

    it("ignores a drag without a URL payload", () => {
        expect(isUrlDrag(["Files"])).toBe(false);
        expect(isUrlDrag([])).toBe(false);
    });
});

describe("urlsFromDrop", () => {
    it("prefers the link list of a dragged tab over the dragged text", () => {
        expect(
            hrefs(
                urlsFromDrop({
                    text: "https://example.com/visible",
                    uriList: "https://example.com/a\r\nhttps://example.com/b"
                })
            )
        ).toEqual(["https://example.com/a", "https://example.com/b"]);
    });

    it("falls back to plain text when the link list is empty", () => {
        expect(hrefs(urlsFromDrop({ text: "見て: https://example.com/article", uriList: "" }))).toEqual([
            "https://example.com/article"
        ]);
    });

    it("returns nothing when the dropped text has no URL", () => {
        expect(urlsFromDrop({ text: "リンクのないテキスト", uriList: "" })).toEqual([]);
    });
});

describe("urlsFromPaste", () => {
    it("finds the URL inside pasted prose", () => {
        expect(hrefs(urlsFromPaste("この記事 https://example.com/article が面白い"))).toEqual([
            "https://example.com/article"
        ]);
    });

    it("returns nothing for prose without a URL", () => {
        expect(urlsFromPaste("ただの文章")).toEqual([]);
    });
});
