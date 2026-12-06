import { describe, expect, it } from "vitest";
import { resolveSwipeAction } from "./swipeActions";

const rest = 0;
const swipeLeft = -50;
const swipeRight = 50;

const actions = {
    left: "delete",
    right: "archive"
} as const;

describe("resolveSwipeAction", () => {
    it("returns null at rest", () => {
        expect(resolveSwipeAction(rest, false, actions)).toBeNull();
    });

    it("deletes on a leftward swipe and archives on a rightward swipe", () => {
        expect(resolveSwipeAction(swipeLeft, false, actions)).toBe("delete");
        expect(resolveSwipeAction(swipeRight, false, actions)).toBe("archive");
    });

    it("unarchives when swiping toward archive on an archived bookmark", () => {
        expect(resolveSwipeAction(swipeRight, true, actions)).toBe("unarchive");
        expect(resolveSwipeAction(swipeLeft, true, actions)).toBe("delete");
    });

    it("opens the editor when either side is set to edit", () => {
        expect(resolveSwipeAction(swipeLeft, false, { ...actions, left: "edit" })).toBe("edit");
        expect(resolveSwipeAction(swipeRight, false, { ...actions, right: "edit" })).toBe("edit");
    });
});
