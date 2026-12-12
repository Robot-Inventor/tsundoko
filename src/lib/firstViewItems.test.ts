import { describe, expect, it } from "vitest";
import { countFirstViewItems } from "./firstViewItems";

describe("countFirstViewItems", () => {
    it.each([
        {
            columns: 1,
            expected: 4,
            gridTop: 100,
            rowHeight: 120,
            viewportHeight: 500
        },
        {
            columns: 3,
            expected: 12,
            gridTop: 100,
            rowHeight: 200,
            viewportHeight: 900
        },
        {
            columns: 4,
            expected: 40,
            gridTop: 100,
            rowHeight: 200,
            viewportHeight: 2000
        },
        {
            columns: 2,
            expected: 2,
            gridTop: 1000,
            rowHeight: 100,
            viewportHeight: 800
        },
        {
            columns: 0,
            expected: 1,
            gridTop: 0,
            rowHeight: 100,
            viewportHeight: 800
        },
        {
            columns: 3,
            expected: 1,
            gridTop: 0,
            rowHeight: 0,
            viewportHeight: 800
        }
    ])("renders $expected items for $columns columns in a $viewportHeight px viewport", ({ expected, ...metrics }) => {
        expect(countFirstViewItems(metrics)).toBe(expected);
    });
});
