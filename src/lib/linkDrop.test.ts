import { expect, it } from "vitest";
import { isUrlDrag, urlsFromDrop, urlsFromPaste } from "./share";

const hrefs = (urls: URL[]): string[] => urls.map((url) => url.href);

it("isUrlDrag accepts a dragged tab or link", () => {
    expect(isUrlDrag(["text/uri-list", "text/plain"])).toBe(true);
    expect(isUrlDrag(["text/plain"])).toBe(true);
});

it("isUrlDrag ignores a drag without a URL payload", () => {
    expect(isUrlDrag(["Files"])).toBe(false);
    expect(isUrlDrag([])).toBe(false);
});

it.each([
    [
        "https://example.com/visible",
        "https://example.com/a\r\nhttps://example.com/b",
        ["https://example.com/a", "https://example.com/b"]
    ],
    ["見て: https://example.com/article", "", ["https://example.com/article"]],
    ["リンクのないテキスト", "", []]
])("urlsFromDrop handles dropped content %j %j", (text, uriList, expected) => {
    expect(hrefs(urlsFromDrop({ text, uriList }))).toEqual(expected);
});

it.each([
    ["この記事 https://example.com/article が面白い", ["https://example.com/article"]],
    ["ただの文章", []]
])("urlsFromPaste handles pasted prose %j", (text, expected) => {
    expect(hrefs(urlsFromPaste(text))).toEqual(expected);
});
