import { describe, expect, it } from "vitest";
import { isReaderTransitionSource, markReaderTransitionSource } from "./readerTransition";

describe("readerTransition", () => {
    it("reports the marked article as the transition source", () => {
        markReaderTransitionSource("bookmark-a");

        expect(isReaderTransitionSource("bookmark-a")).toBe(true);
    });

    it("reports only the article marked last", () => {
        markReaderTransitionSource("bookmark-a");
        markReaderTransitionSource("bookmark-b");

        expect(isReaderTransitionSource("bookmark-a")).toBe(false);
        expect(isReaderTransitionSource("bookmark-b")).toBe(true);
    });
});
