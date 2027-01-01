import { expect, it } from "vitest";
import { isPullArmed, pullOffset, shouldClaimPull, shouldYieldToScroll } from "./pullToRefresh";

const none = 0;
const small = 2;
const tiny = 4;
const clear = 20;
const upward = -20;
const longUpward = -100;
const longPull = 100;
const dampedPull = 50;
const pullThresholdOffset = 64;
const onePixel = 1;

it.each([
    ["damps a downward drag", [longPull, dampedPull]],
    ["ignores an upward drag", [longUpward, none]],
    ["stays at rest without movement", [none, none]]
] as const)("pullOffset %s", (_name, [deltaY, expected]) => {
    expect(pullOffset(deltaY)).toBe(expected);
});

it.each([
    ["arms at the threshold", [pullThresholdOffset, true]],
    ["stays unarmed below the threshold", [pullThresholdOffset - onePixel, false]]
] as const)("isPullArmed %s", (_name, [offsetPx, expected]) => {
    expect(isPullArmed(offsetPx)).toBe(expected);
});

it.each([
    ["claims a downward vertical drag", [small, clear, true]],
    ["rejects a horizontal drag", [clear, small, false]],
    ["rejects an upward drag", [none, upward, false]],
    ["leaves small movements to the browser", [small, tiny, false]]
] as const)("shouldClaimPull %s", (_name, [deltaX, deltaY, expected]) => {
    expect(shouldClaimPull(deltaX, deltaY)).toBe(expected);
});

it.each([
    ["yields a horizontal drag to the card swipe", [clear, small, true]],
    ["yields an upward drag to native scrolling", [none, upward, true]],
    ["waits while the movement is still small", [small, tiny, false]]
] as const)("shouldYieldToScroll %s", (_name, [deltaX, deltaY, expected]) => {
    expect(shouldYieldToScroll(deltaX, deltaY)).toBe(expected);
});
