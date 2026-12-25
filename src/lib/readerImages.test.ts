import { aboveFoldReaderImageUrls, resolveRelativeUrls, withImageDimensions } from "./readerImages";
import { expect, it } from "vitest";

const belowFoldRepetitions = 2000;
const nearFoldRepetitions = 50;
const heroImage = "https://example.com/hero.png";
const inlineImage = "https://example.com/inline.png";
const belowFoldImage = "https://example.com/below-fold.png";
const queryImage = "https://example.com/hero.png?width=800";
const relativeImage = "https://example.com/media/diagram.png";
const articleUrl = "https://example.com/blog/post";

const dimensions = {
    height: 900,
    width: 1600
} as const;

const sizes = new Map([
    [heroImage, dimensions],
    [queryImage, dimensions],
    [relativeImage, dimensions]
]);

const nearFoldContent = [`![hero](${heroImage})`, "本文".repeat(nearFoldRepetitions), `![inline](${inlineImage})`].join(
    ""
);

const farFoldContent = [
    `![hero](${heroImage})`,
    "本文".repeat(belowFoldRepetitions),
    `![hero again](${heroImage})`,
    `![far](${belowFoldImage})`
].join("");

const escapedContent = "![screenshot](https://example.com/diagram.png\\&w=1920\\&q=75)";
const unescapedUrl = "https://example.com/diagram.png&w=1920&q=75";

const entityContent = `<img src="https://example.com/a.png?x=1&amp;y=2" alt="a">`;
const decodedUrl = "https://example.com/a.png?x=1&y=2";

const parenContent = "![screenshot](https://example.com/diagram_(1).png)";
const parenUrl = "https://example.com/diagram_(1).png";

const heroHtml = `<img data-markdown="img" src="${heroImage}" alt="hero" loading="lazy">`;
const fullySizedHtml = `<img width="640" height="360" src="${heroImage}" alt="hero">`;
const relativeHtml = `<img src="/media/diagram.png" alt="diagram">`;
const unknownHtml = `<img src="${belowFoldImage}" alt="far">`;

it.each([
    ["returns the first image and images near the start of the article", nearFoldContent, [heroImage, inlineImage]],
    ["excludes images far below the start and de-duplicates repeated urls", farFoldContent, [heroImage]],
    ["unescapes escaped characters in image urls", escapedContent, [unescapedUrl]],
    ["decodes &amp; in raw html image urls", entityContent, [decodedUrl]],
    ["keeps parentheses in image urls", parenContent, [parenUrl]],
    ["finds raw html images", `<p><img src="${heroImage}" alt="hero"></p>`, [heroImage]]
] as const)("aboveFoldReaderImageUrls %s", (_name, content, expected) => {
    expect(aboveFoldReaderImageUrls(content)).toEqual(expected);
});

it("aboveFoldReaderImageUrls resolves relative image urls against the article url", () => {
    expect(aboveFoldReaderImageUrls("![screenshot](/media/diagram.png)", articleUrl)).toEqual([
        "https://example.com/media/diagram.png"
    ]);
});

it.each([
    ["reserves aspect ratio", heroHtml, ['width="1600"', 'height="900"']],
    ["injects uppercase dimensions", `<IMG SRC="${heroImage}" ALT="hero">`, ['width="1600"']],
    ["leaves fully sized tags unchanged", fullySizedHtml, fullySizedHtml],
    ["adds missing height", `<img width="640" src="${heroImage}" alt="hero">`, ['height="900"']],
    ["injects query url dimensions", `<img src="${queryImage}" alt="hero">`, ['width="1600"']],
    ["rewrites relative src", relativeHtml, [`src="${relativeImage}"`, 'width="1600"']],
    ["leaves unknown images unchanged", unknownHtml, unknownHtml]
] as const)("withImageDimensions %s", (_name, html, expected) => {
    const result = withImageDimensions(html, sizes, articleUrl);

    if (typeof expected === "string") {
        expect(result).toBe(expected);
    } else {
        for (const fragment of expected) {
            expect(result).toContain(fragment);
        }
    }
});

it("resolveRelativeUrls resolves relative hrefs against the article url and keeps absolute urls", () => {
    const html = `<a href="/tag/how-to/">tag</a><a href="https://example.org/other">other</a>`;

    expect(resolveRelativeUrls(html, articleUrl)).toBe(
        `<a href="https://example.com/tag/how-to/">tag</a><a href="https://example.org/other">other</a>`
    );
});
