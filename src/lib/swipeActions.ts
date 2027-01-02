import type { BookmarkActionKind } from "./bookmarkClient";
import { restingOffsetPx } from "./swipe";

const swipeActionValues = ["archive", "delete", "edit"] as const;
const readerSwipeActionValues = [...swipeActionValues, "close"] as const;

type SwipeAction = (typeof swipeActionValues)[number];
type ReaderSwipeAction = (typeof readerSwipeActionValues)[number];

type SwipeTarget = BookmarkActionKind | "edit";
type ReaderSwipeTarget = SwipeTarget | "close";

interface SwipeActions {
    left: SwipeAction;
    right: SwipeAction;
}

const defaultSwipeActions = {
    left: "delete",
    right: "archive"
} as const satisfies SwipeActions;

const defaultReaderSwipeAction = "archive" as const satisfies ReaderSwipeAction;

const parseAction = <T extends string>(value: unknown, fallback: T, values: readonly T[]): T =>
    values.find((candidate) => candidate === value) ?? fallback;

const parseSwipeAction = (value: unknown, fallback: SwipeAction): SwipeAction =>
    parseAction(value, fallback, swipeActionValues);

const parseReaderSwipeAction = (value: unknown, fallback: ReaderSwipeAction): ReaderSwipeAction =>
    parseAction(value, fallback, readerSwipeActionValues);

const resolveSwipeTarget = <T extends SwipeAction | ReaderSwipeAction>(action: T, archived: boolean): T | "unarchive" =>
    archived && action === "archive" ? "unarchive" : action;

const resolveSwipeAction = (offsetPx: number, archived: boolean, { left, right }: SwipeActions): SwipeTarget | null => {
    if (offsetPx === restingOffsetPx) return null;

    const action = offsetPx < restingOffsetPx ? left : right;

    return resolveSwipeTarget(action, archived);
};

export {
    defaultReaderSwipeAction,
    defaultSwipeActions,
    parseReaderSwipeAction,
    parseSwipeAction,
    readerSwipeActionValues,
    resolveSwipeAction,
    resolveSwipeTarget,
    type ReaderSwipeAction,
    type ReaderSwipeTarget,
    type SwipeAction,
    type SwipeActions,
    type SwipeTarget,
    swipeActionValues
};
