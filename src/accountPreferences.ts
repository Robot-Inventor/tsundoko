import { sortByValues } from "./lib/bookmarkSort";
import { swipeActionValues } from "./lib/swipeActions";
import { type } from "arktype";

const accountPatchRequest = type({
    "+": "delete",
    "locale?": '"ja" | "en"',
    "readerMode?": "boolean",
    "sortByActive?": type.enumerated(...sortByValues),
    "sortByArchived?": type.enumerated(...sortByValues),
    "swipeActionLeft?": type.enumerated(...swipeActionValues),
    "swipeActionRight?": type.enumerated(...swipeActionValues)
});

const invalidPatchError = (
    body: unknown
): "auth.invalidLocale" | "auth.invalidReaderMode" | "auth.invalidSortBy" | "auth.invalidSwipeAction" => {
    const hasField = (name: string): boolean => typeof body === "object" && body !== null && name in body;

    if (hasField("locale")) {
        return "auth.invalidLocale";
    }

    if (hasField("readerMode")) {
        return "auth.invalidReaderMode";
    }

    if (hasField("swipeActionLeft") || hasField("swipeActionRight")) {
        return "auth.invalidSwipeAction";
    }

    return "auth.invalidSortBy";
};

const parseAccountPreferences = (body: unknown): typeof accountPatchRequest.infer | null => {
    const parsed = accountPatchRequest(body);

    return parsed instanceof type.errors ? null : parsed;
};

export { invalidPatchError, parseAccountPreferences };
