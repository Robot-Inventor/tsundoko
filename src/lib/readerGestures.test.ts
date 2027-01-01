import {
    type ReleaseAction,
    clampPullUpOffset,
    isAtScrollBottom,
    isPlainClick,
    isPullUpArmed,
    pullUpIconPx,
    resolveAxis,
    resolveRelease,
    shouldClaimNativePull
} from "./readerGestures";
import { expect, it } from "vitest";

const width = 400;
const height = 800;
const tallHeight = 2000;
const quarterDivisor = 4;
const fifthDivisor = 5;
const commitOffset = width / quarterDivisor;
const closeOffset = height / fifthDivisor;
const relatedItemHeight = 76;
const relatedItemsToArchive = 1.5;
const iconRevealRatio = 0.5;
const pullUpCommitOffset = relatedItemHeight * relatedItemsToArchive;
const pullUpIconOffset = pullUpCommitOffset * iconRevealRatio;
const onePixel = 1;
const noOffset = 0;
const clearDrag = 30;
const oppositeDrift = 4;
const smallDrag = 6;
const horizontal = "horizontal";
const scrollY = 10;
const viewportHeight = 800;
const documentEnd = scrollY + viewportHeight;
const subPixel = 0.5;
const twoPixels = 2;

const release = (axis: "horizontal" | "pullUp" | "vertical", offset: number, releaseHeight = height): ReleaseAction =>
    resolveRelease({
        axis,
        height: releaseHeight,
        offsetX: axis === horizontal ? offset : noOffset,
        offsetY: axis === horizontal ? noOffset : offset,
        width
    });

it.each([
    ["claims a clearly horizontal drag as the neighbor gesture", [-clearDrag, oppositeDrift, false, false, horizontal]],
    ["claims a downward drag as close only at the top", [oppositeDrift, clearDrag, true, false, "vertical"]],
    ["rejects a downward drag away from the top", [oppositeDrift, clearDrag, false, false, null]],
    [
        "claims an upward drag as the archive action only at the bottom",
        [oppositeDrift, -clearDrag, false, true, "pullUp"]
    ],
    ["rejects an upward drag away from the bottom", [oppositeDrift, -clearDrag, false, false, null]],
    ["leaves an upward drag at the top to the reader", [oppositeDrift, -clearDrag, true, false, null]],
    ["claims an upward drag on a short article at both edges", [oppositeDrift, -clearDrag, true, true, "pullUp"]],
    ["claims a downward drag on a short article at both edges", [oppositeDrift, clearDrag, true, true, "vertical"]],
    ["leaves small movements to the browser so taps keep working", [smallDrag, smallDrag, true, false, null]]
] as const)("resolveAxis %s", (_name, [offsetX, offsetY, atScrollTop, atScrollBottom, expected]) => {
    expect(resolveAxis(offsetX, offsetY, { atBottom: atScrollBottom, atTop: atScrollTop })).toBe(expected);
});

it.each([
    ["commits next past a quarter of the width", [horizontal, -commitOffset - onePixel, "next"]],
    ["commits next at a quarter of the width", [horizontal, -commitOffset, "next"]],
    ["commits prev on the other side", [horizontal, commitOffset, "prev"]],
    ["returns a short drag to rest", [horizontal, commitOffset - onePixel, "rest"]],
    ["closes past a fifth of the viewport height", ["vertical", closeOffset, "close"]],
    ["rests below a fifth of the viewport height", ["vertical", closeOffset - onePixel, "rest"]],
    ["archives after pulling up one and a half related items", ["pullUp", -pullUpCommitOffset, "pullUp"]],
    ["rests below one and a half related items upward", ["pullUp", -pullUpCommitOffset + onePixel, "rest"]]
] as const)("resolveRelease %s", (_name, [axis, offset, expected]) => {
    expect(release(axis, offset)).toBe(expected);
});

it("requires the same archive pull-up distance on a taller viewport", () => {
    expect(release("pullUp", -pullUpCommitOffset, tallHeight)).toBe("pullUp");
    expect(release("pullUp", -pullUpCommitOffset + onePixel, tallHeight)).toBe("rest");
});

it("reveals the archive icon halfway to the commit distance", () => {
    expect(pullUpIconPx).toBe(pullUpIconOffset);
});

it.each([
    ["clamps a long pull-up to one viewport height", -tallHeight, -height],
    ["keeps a short pull-up as dragged", -smallDrag, -smallDrag],
    ["does not apply a downward drag as a pull-up", smallDrag, noOffset]
] as const)("clampPullUpOffset %s", (_name, deltaY, expected) => {
    expect(clampPullUpOffset(deltaY, height)).toBe(expected);
});

it("arms the archive icon at the fixed reveal distance", () => {
    expect(isPullUpArmed(-pullUpIconOffset)).toBe(true);
    expect(isPullUpArmed(-pullUpIconOffset + onePixel)).toBe(false);
});

it.each([
    ["claims a dominant downward drag at the scroll top", [oppositeDrift, clearDrag, true, false, true]],
    ["leaves the gesture alone away from the scroll top", [oppositeDrift, clearDrag, false, false, false]],
    ["claims a dominant upward drag at the scroll bottom", [oppositeDrift, -clearDrag, false, true, true]],
    ["leaves the gesture alone away from the scroll bottom", [oppositeDrift, -clearDrag, false, false, false]],
    ["leaves horizontal drags to the browser", [clearDrag, oppositeDrift, true, true, false]],
    ["leaves upward drags at the top to the browser", [oppositeDrift, -clearDrag, true, false, false]]
] as const)("shouldClaimNativePull %s", (_name, [offsetX, offsetY, atScrollTop, atScrollBottom, expected]) => {
    expect(shouldClaimNativePull(offsetX, offsetY, { atBottom: atScrollBottom, atTop: atScrollTop })).toBe(expected);
});

it.each([
    ["is at the bottom when the viewport reaches the document end", [documentEnd, true]],
    ["is not at the bottom before the document end", [documentEnd + twoPixels, false]],
    ["treats sub-pixel rounding at the document end as the bottom", [documentEnd + subPixel, true]]
] as const)("isAtScrollBottom %s", (_name, [scrollHeight, expected]) => {
    expect(isAtScrollBottom(scrollY, viewportHeight, scrollHeight)).toBe(expected);
});

const plainClick = {
    altKey: false,
    button: noOffset,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false
} as const;

it("accepts only a plain primary-button click", () => {
    expect(isPlainClick(plainClick)).toBe(true);
    expect(isPlainClick({ ...plainClick, button: onePixel })).toBe(false);
    expect(isPlainClick({ ...plainClick, ctrlKey: true })).toBe(false);
    expect(isPlainClick({ ...plainClick, metaKey: true })).toBe(false);
    expect(isPlainClick({ ...plainClick, shiftKey: true })).toBe(false);
    expect(isPlainClick({ ...plainClick, altKey: true })).toBe(false);
});
