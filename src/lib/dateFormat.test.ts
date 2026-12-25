import { expect, it } from "vitest";
import { formatPublishedAt } from "./i18n";

it("formatPublishedAt keeps a date-only publication on its calendar date without a clock time", () => {
    expect(formatPublishedAt("en", "2023-06-07T00:00:00.000Z", "")).toBe("Jun 7, 2023");
    expect(formatPublishedAt("ja", "2023-06-07T00:00:00.000Z", "")).toBe("2023/06/07");
});

it("formatPublishedAt returns the empty label when there is no publication date", () => {
    expect(formatPublishedAt("en", null, "Unknown")).toBe("Unknown");
});
