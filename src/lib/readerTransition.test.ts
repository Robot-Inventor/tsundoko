import { describe, expect, it } from "vitest";
import {
    isReaderTransitionSource,
    markReaderTransitionSource,
    rememberLeftLocation,
    shouldCapReaderPane
} from "./readerTransition";

describe("readerTransition", () => {
    it("reports only the article marked last", () => {
        markReaderTransitionSource("bookmark-a");
        expect(isReaderTransitionSource("bookmark-a")).toBe(true);

        markReaderTransitionSource("bookmark-b");

        expect(isReaderTransitionSource("bookmark-a")).toBe(false);
        expect(isReaderTransitionSource("bookmark-b")).toBe(true);
    });

    it("caps fresh locations but not locations that were left before", () => {
        expect(shouldCapReaderPane("cap-fresh-key")).toBe(true);

        rememberLeftLocation("cap-left-key");

        expect(shouldCapReaderPane("cap-left-key")).toBe(false);
        expect(shouldCapReaderPane("cap-other-fresh-key")).toBe(true);
    });
});
