/* oxlint-disable no-magic-numbers -- The paragraph count only needs to make the page readerable. */
import { describe, expect, it } from "vitest";
import { extractArticleContent } from "./articleContent";

const paragraph = "アフォーダンスという考えかたをご存知だろうか。人が環境を認知していく仕組みについて考えてみよう。";

const articleHtml = [
    "<html><head><title>アフォーダンスとコードについて</title></head><body><article>",
    `<p>${paragraph.repeat(15)}</p>`,
    "<table><thead><tr><th>処理</th><th>時間</th></tr></thead><tbody><tr><td>読み取り</td><td>166.8</td></tr></tbody></table>",
    `<p>この段落は<del>取り消し線</del>を含む。</p>`,
    "</article></body></html>"
].join("");

describe("extractArticleContent", () => {
    it("converts GFM elements such as tables and strikethrough to Markdown instead of dropping the body", async () => {
        const markdown = await extractArticleContent(articleHtml);

        expect(markdown).toMatch(/^\|.+\|/mu);
        expect(markdown).toContain("読み取り");
        expect(markdown).toContain("166.8");
        expect(markdown).toContain("~~取り消し線~~");
    });
});
