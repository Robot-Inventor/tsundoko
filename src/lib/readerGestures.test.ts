import {
    type ReleaseAction,
    edgeResistance,
    paneContentOffset,
    resolveAxis,
    resolveRelease,
    shouldClaimNativePull
} from "./readerGestures";
import { describe, expect, it } from "vitest";

// A page 400 wide commits at a quarter (100px); a viewport 800 tall closes at a fifth (160px).
const width = 400;
const height = 800;
const quarterDivisor = 4;
const fifthDivisor = 5;
const commitOffset = width / quarterDivisor;
const closeOffset = height / fifthDivisor;
const onePixel = 1;
const noOffset = 0;
const scrolledDown = 480;
const restoredOffset = 320;
// Past the 8px activation slop, with only a small drift on the other axis.
const clearDrag = 30;
const oppositeDrift = 4;
const smallDrag = 6;

const horizontalRelease = (offsetX: number): ReleaseAction =>
    resolveRelease({
        axis: "horizontal",
        height,
        offsetX,
        offsetY: noOffset,
        width
    });

const verticalRelease = (offsetY: number): ReleaseAction =>
    resolveRelease({
        axis: "vertical",
        height,
        offsetX: noOffset,
        offsetY,
        width
    });

describe("resolveAxis", () => {
    it("claims a clearly horizontal drag as the neighbor gesture", () => {
        expect(resolveAxis(-clearDrag, oppositeDrift, false)).toBe("horizontal");
    });

    it("claims a downward drag as the close gesture only at the very top", () => {
        expect(resolveAxis(oppositeDrift, clearDrag, true)).toBe("vertical");
        expect(resolveAxis(oppositeDrift, clearDrag, false)).toBeNull();
    });

    it("leaves small movements to the browser so taps keep working", () => {
        expect(resolveAxis(smallDrag, smallDrag, true)).toBeNull();
    });

    it("leaves an upward drag to the native reader scroll", () => {
        expect(resolveAxis(oppositeDrift, -clearDrag, true)).toBeNull();
    });
});

describe("resolveRelease", () => {
    it("commits to the next article past a quarter of the width", () => {
        expect(horizontalRelease(-commitOffset - onePixel)).toBe("next");
        expect(horizontalRelease(-commitOffset)).toBe("next");
    });

    it("commits to the previous article on the other side", () => {
        expect(horizontalRelease(commitOffset)).toBe("prev");
    });

    it("returns a short drag to rest", () => {
        expect(horizontalRelease(commitOffset - onePixel)).toBe("rest");
    });

    it("closes the reader past a fifth of the viewport height", () => {
        expect(verticalRelease(closeOffset)).toBe("close");
        expect(verticalRelease(closeOffset - onePixel)).toBe("rest");
    });
});

describe("shouldClaimNativePull", () => {
    it("claims a dominant downward drag at the scroll top", () => {
        expect(shouldClaimNativePull(oppositeDrift, clearDrag, true)).toBe(true);
    });

    it("leaves the gesture alone away from the scroll top", () => {
        expect(shouldClaimNativePull(oppositeDrift, clearDrag, false)).toBe(false);
    });

    it("leaves horizontal and upward drags to the browser", () => {
        expect(shouldClaimNativePull(clearDrag, oppositeDrift, true)).toBe(false);
        expect(shouldClaimNativePull(oppositeDrift, -clearDrag, true)).toBe(false);
    });
});

describe("edgeResistance", () => {
    it("keeps the finger in charge while softening the travel", () => {
        expect(edgeResistance).toBeGreaterThan(noOffset);
        expect(edgeResistance).toBeLessThan(onePixel);
    });
});

describe("paneContentOffset", () => {
    it("shows a never-read neighbor from its top while the page is scrolled down", () => {
        expect(paneContentOffset(scrolledDown, noOffset)).toBe(scrolledDown);
    });

    it("shows a revisited neighbor from its stored position", () => {
        expect(paneContentOffset(scrolledDown, restoredOffset)).toBe(scrolledDown - restoredOffset);
    });

    it("keeps both articles aligned at the scroll top", () => {
        expect(paneContentOffset(noOffset, restoredOffset)).toBe(-restoredOffset);
    });
});
