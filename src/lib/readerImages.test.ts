import { aboveFoldReaderImageUrls, resolveRelativeUrls, withImageDimensions } from "./readerImages";
import { describe, expect, it } from "vitest";

const belowFoldRepetitions = 2000;
const nearFoldRepetitions = 50;
const heroImage = "https://example.com/hero.png";
const inlineImage = "https://example.com/inline.png";
const belowFoldImage = "https://example.com/below-fold.png";

describe("aboveFoldReaderImageUrls", () => {
    it("returns the first image and images near the start of the article", () => {
        const content = [`![hero](${heroImage})`, "本文".repeat(nearFoldRepetitions), `![inline](${inlineImage})`].join(
            ""
        );

        expect(aboveFoldReaderImageUrls(content)).toEqual([heroImage, inlineImage]);
    });

    it("excludes images far below the start and de-duplicates repeated urls", () => {
        const content = [
            `![hero](${heroImage})`,
            "本文".repeat(belowFoldRepetitions),
            `![hero again](${heroImage})`,
            `![far](${belowFoldImage})`
        ].join("");

        expect(aboveFoldReaderImageUrls(content)).toEqual([heroImage]);
    });

    it("unescapes escaped characters in image urls", () => {
        const content = "![screenshot](https://example.com/diagram.png\\&w=1920\\&q=75)";

        expect(aboveFoldReaderImageUrls(content)).toEqual(["https://example.com/diagram.png&w=1920&q=75"]);
    });

    it("decodes &amp; in raw html image urls", () => {
        const content = `<img src="https://example.com/a.png?x=1&amp;y=2" alt="a">`;

        expect(aboveFoldReaderImageUrls(content)).toEqual(["https://example.com/a.png?x=1&y=2"]);
    });

    it("resolves relative image urls against the article url", () => {
        const content = "![screenshot](/media/diagram.png)";

        expect(aboveFoldReaderImageUrls(content, "https://example.com/blog/post")).toEqual([
            "https://example.com/media/diagram.png"
        ]);
    });

    it("keeps parentheses in image urls", () => {
        const content = "![screenshot](https://example.com/diagram_(1).png)";

        expect(aboveFoldReaderImageUrls(content)).toEqual(["https://example.com/diagram_(1).png"]);
    });

    it("finds raw html images", () => {
        const content = `<p><img src="${heroImage}" alt="hero"></p>`;

        expect(aboveFoldReaderImageUrls(content)).toEqual([heroImage]);
    });
});

describe("withImageDimensions", () => {
    const sizes = new Map([
        [
            heroImage,
            {
                height: 900,
                width: 1600
            }
        ]
    ]);

    it("injects width and height so the browser reserves the aspect ratio before loading", () => {
        const html = `<img data-markdown="img" src="${heroImage}" alt="hero" loading="lazy">`;

        expect(withImageDimensions(html, sizes)).toContain('width="1600"');
        expect(withImageDimensions(html, sizes)).toContain('height="900"');
    });

    it("injects dimensions into uppercase tags and leaves fully sized tags unchanged", () => {
        const upperHtml = `<IMG SRC="${heroImage}" ALT="hero">`;
        const fullySizedHtml = `<img width="640" height="360" src="${heroImage}" alt="hero">`;
        const widthOnlyHtml = `<img width="640" src="${heroImage}" alt="hero">`;

        expect(withImageDimensions(upperHtml, sizes)).toContain('width="1600"');
        expect(withImageDimensions(fullySizedHtml, sizes)).toBe(fullySizedHtml);
        expect(withImageDimensions(widthOnlyHtml, sizes)).toContain('height="900"');
    });

    it("injects dimensions when the url itself contains a width query parameter", () => {
        const queryImage = "https://example.com/hero.png?width=800";
        const querySizes = new Map([
            [
                queryImage,
                {
                    height: 900,
                    width: 1600
                }
            ]
        ]);

        const html = `<img src="${queryImage}" alt="hero">`;

        expect(withImageDimensions(html, querySizes)).toContain('width="1600"');
    });

    it("rewrites relative srcs to absolute urls and injects dimensions for them", () => {
        const absoluteSizes = new Map([
            [
                "https://example.com/media/diagram.png",
                {
                    height: 900,
                    width: 1600
                }
            ]
        ]);

        const html = `<img src="/media/diagram.png" alt="diagram">`;
        const result = withImageDimensions(html, absoluteSizes, "https://example.com/blog/post");

        expect(result).toContain('src="https://example.com/media/diagram.png"');
        expect(result).toContain('width="1600"');
    });

    it("leaves images without known dimensions unchanged", () => {
        const html = `<img src="${belowFoldImage}" alt="far">`;

        expect(withImageDimensions(html, sizes)).toBe(html);
    });
});

describe("resolveRelativeUrls", () => {
    it("resolves relative hrefs against the article url and keeps absolute urls", () => {
        const html = `<a href="/tag/how-to/">tag</a><a href="https://example.org/other">other</a>`;

        expect(resolveRelativeUrls(html, "https://example.com/blog/post")).toBe(
            `<a href="https://example.com/tag/how-to/">tag</a><a href="https://example.org/other">other</a>`
        );
    });
});
