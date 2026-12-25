import { expect, it } from "vitest";
import { extractPublishedDate } from "./preview";

it.each([
    ["prefers OGP time", ["2024-01-15T10:30:00Z", "2020-01-01", "2019-01-01"], "2024-01-15T10:30:00.000Z"],
    ["falls back to JSON-LD datePublished", ["", "2023-06-07", "2019-01-01"], "2023-06-07T00:00:00.000Z"],
    ["uses the scraper date fallback last", ["", "", "2021-02-03"], "2021-02-03T00:00:00.000Z"]
] as const)("extractPublishedDate %s", (_name, [articlePublishedTime, jsonLdDate, ogDate], expected) => {
    const jsonLD = jsonLdDate
        ? [
              {
                  "@graph": [
                      {
                          datePublished: jsonLdDate
                      }
                  ]
              }
          ]
        : [];

    expect(extractPublishedDate({ articlePublishedTime, jsonLD, ogDate })?.toISOString()).toBe(expected);
});

it("extractPublishedDate returns null for missing or unparseable dates", () => {
    expect(extractPublishedDate({})).toBeNull();
    expect(extractPublishedDate({ articlePublishedTime: "not a date", ogDate: "  " })).toBeNull();
});
