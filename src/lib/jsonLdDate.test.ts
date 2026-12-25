import { expect, it } from "vitest";
import { jsonLdDatePublished } from "./preview";

const node = (value: object): object => value;

it("jsonLdDatePublished reads datePublished from a top-level object", () => {
    expect(jsonLdDatePublished([node({ "@type": "Article", datePublished: "2024-01-15T09:00:00Z" })])).toBe(
        "2024-01-15T09:00:00Z"
    );
});

it("jsonLdDatePublished finds datePublished inside @graph and nested arrays", () => {
    expect(
        jsonLdDatePublished([
            node({
                "@graph": [
                    node({ "@type": "WebSite", name: "Example" }),
                    node({ "@type": "NewsArticle", datePublished: ["2023-05-01", "2024-05-01"] })
                ]
            })
        ])
    ).toBe("2023-05-01");
});

it("jsonLdDatePublished accepts a full IRI key and an expanded @value", () => {
    expect(
        jsonLdDatePublished([node({ "https://schema.org/datePublished": node({ "@value": "2022-03-04T00:00:00Z" }) })])
    ).toBe("2022-03-04T00:00:00Z");
});

it("jsonLdDatePublished returns null when there is no usable date", () => {
    expect(jsonLdDatePublished()).toBeNull();
    expect(jsonLdDatePublished([node({ "@type": "Article", dateModified: "2024-01-15" })])).toBeNull();
    expect(jsonLdDatePublished([node({ datePublished: "  " })])).toBeNull();
});
