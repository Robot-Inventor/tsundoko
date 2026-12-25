import { type ReleaseAction, resolveAxis, resolveRelease, shouldClaimNativePull } from "./readerGestures";
import { expect, it } from "vitest";

const width = 400;
const height = 800;
const quarterDivisor = 4;
const fifthDivisor = 5;
const commitOffset = width / quarterDivisor;
const closeOffset = height / fifthDivisor;
const onePixel = 1;
const noOffset = 0;
const clearDrag = 30;
const oppositeDrift = 4;
const smallDrag = 6;
const horizontal = "horizontal";

const release = (axis: "horizontal" | "vertical", offset: number): ReleaseAction =>
    resolveRelease({
        axis,
        height,
        offsetX: axis === horizontal ? offset : noOffset,
        offsetY: axis === horizontal ? noOffset : offset,
        width
    });

it.each([
    ["claims a clearly horizontal drag as the neighbor gesture", [-clearDrag, oppositeDrift, false, horizontal]],
    ["claims a downward drag as close only at the top", [oppositeDrift, clearDrag, true, "vertical"]],
    ["rejects a downward drag away from the top", [oppositeDrift, clearDrag, false, null]],
    ["leaves small movements to the browser so taps keep working", [smallDrag, smallDrag, true, null]],
    ["leaves an upward drag to the native reader scroll", [oppositeDrift, -clearDrag, true, null]]
] as const)("resolveAxis %s", (_name, [offsetX, offsetY, atScrollTop, expected]) => {
    expect(resolveAxis(offsetX, offsetY, atScrollTop)).toBe(expected);
});

it.each([
    ["commits next past a quarter of the width", [horizontal, -commitOffset - onePixel, "next"]],
    ["commits next at a quarter of the width", [horizontal, -commitOffset, "next"]],
    ["commits prev on the other side", [horizontal, commitOffset, "prev"]],
    ["returns a short drag to rest", [horizontal, commitOffset - onePixel, "rest"]],
    ["closes past a fifth of the viewport height", ["vertical", closeOffset, "close"]],
    ["rests below a fifth of the viewport height", ["vertical", closeOffset - onePixel, "rest"]]
] as const)("resolveRelease %s", (_name, [axis, offset, expected]) => {
    expect(release(axis, offset)).toBe(expected);
});

it.each([
    ["claims a dominant downward drag at the scroll top", [oppositeDrift, clearDrag, true, true]],
    ["leaves the gesture alone away from the scroll top", [oppositeDrift, clearDrag, false, false]],
    ["leaves horizontal drags to the browser", [clearDrag, oppositeDrift, true, false]],
    ["leaves upward drags to the browser", [oppositeDrift, -clearDrag, true, false]]
] as const)("shouldClaimNativePull %s", (_name, [offsetX, offsetY, atScrollTop, expected]) => {
    expect(shouldClaimNativePull(offsetX, offsetY, atScrollTop)).toBe(expected);
});
