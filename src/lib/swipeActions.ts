import type { BookmarkActionKind } from "./bookmarkClient";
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

const defaultReaderSwipeAction = "archive" as const satisfies SwipeAction;

const parseSwipeAction = (value: unknown, fallback: SwipeAction): SwipeAction =>
    swipeActionValues.find((candidate) => candidate === value) ?? fallback;

const resolveSwipeTarget = (action: SwipeAction, archived: boolean): SwipeTarget =>
    archived && action === "archive" ? "unarchive" : action;

const resolveSwipeAction = (offsetPx: number, archived: boolean, { left, right }: SwipeActions): SwipeTarget | null => {
    if (offsetPx === restingOffsetPx) return null;

    const action = offsetPx < restingOffsetPx ? left : right;

    return resolveSwipeTarget(action, archived);
};

export {
    defaultReaderSwipeAction,
    defaultSwipeActions,
    parseSwipeAction,
    resolveSwipeAction,
    resolveSwipeTarget,
    type SwipeAction,
    type SwipeActions,
    type SwipeTarget,
    swipeActionValues
};
