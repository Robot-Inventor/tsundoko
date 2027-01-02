import { expect, it } from "vitest";
import { parseReaderSwipeAction, parseSwipeAction, resolveSwipeAction, resolveSwipeTarget } from "./swipeActions";

const rest = 0;
const swipeLeft = -50;
const swipeRight = 50;

it.each([
    ["returns null at rest", [rest, false, "delete", "archive", null]],
    ["deletes on a leftward swipe", [swipeLeft, false, "delete", "archive", "delete"]],
    ["archives on a rightward swipe", [swipeRight, false, "delete", "archive", "archive"]],
    ["unarchives when archived and swiping toward archive", [swipeRight, true, "delete", "archive", "unarchive"]],
    ["deletes when archived and swiping toward delete", [swipeLeft, true, "delete", "archive", "delete"]],
    ["opens the editor when the left side is edit", [swipeLeft, false, "edit", "archive", "edit"]],
    ["opens the editor when the right side is edit", [swipeRight, false, "delete", "edit", "edit"]]
] as const)("resolveSwipeAction %s", (_name, [offset, archived, left, right, expected]) => {
    expect(resolveSwipeAction(offset, archived, { left, right })).toBe(expected);
});

it("accepts close only for the reader pull-up action", () => {
    expect(parseReaderSwipeAction("close", "archive")).toBe("close");
    expect(parseSwipeAction("close", "archive")).toBe("archive");
});

it("keeps close when the bookmark is archived", () => {
    expect(resolveSwipeTarget("close", true)).toBe("close");
    expect(resolveSwipeTarget("archive", true)).toBe("unarchive");
});
