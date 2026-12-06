import type { BookmarkActionKind } from "./bookmarkActions";
import { restingOffsetPx } from "./swipe";

const swipeActionValues = ["archive", "delete", "edit"] as const;

type SwipeAction = (typeof swipeActionValues)[number];

type SwipeTarget = BookmarkActionKind | "edit";

interface SwipeActions {
    left: SwipeAction;
    right: SwipeAction;
}

const defaultSwipeActions = {
    left: "delete",
    right: "archive"
} as const satisfies SwipeActions;

const parseSwipeAction = (value: unknown, fallback: SwipeAction): SwipeAction =>
    swipeActionValues.find((candidate) => candidate === value) ?? fallback;

const resolveSwipeAction = (offsetPx: number, archived: boolean, { left, right }: SwipeActions): SwipeTarget | null => {
    if (offsetPx === restingOffsetPx) return null;

    // The archived list has no "archive" state left, so the gesture keeps working by unarchiving there.
    const action = offsetPx < restingOffsetPx ? left : right;

    if (action !== "archive") {
        return action;
    }

    return archived ? "unarchive" : "archive";
};

export {
    type SwipeAction,
    type SwipeActions,
    type SwipeTarget,
    defaultSwipeActions,
    parseSwipeAction,
    resolveSwipeAction,
    swipeActionValues
};
