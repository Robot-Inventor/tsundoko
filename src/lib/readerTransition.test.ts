import { describe, expect, it } from "vitest";
import { isReaderTransitionSource, markReaderTransitionSource } from "./readerTransition";

describe("readerTransition", () => {
    it("reports only the article marked last", () => {
        markReaderTransitionSource("bookmark-a");
        expect(isReaderTransitionSource("bookmark-a")).toBe(true);

        markReaderTransitionSource("bookmark-b");

        expect(isReaderTransitionSource("bookmark-a")).toBe(false);
        expect(isReaderTransitionSource("bookmark-b")).toBe(true);
    });
});
