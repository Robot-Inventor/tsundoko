import { readerSwipeActionValues, swipeActionValues } from "./lib/swipeActions";
import { localeSchema } from "./lib/i18n";
import { sortByValues } from "./lib/bookmark";
import { type } from "arktype";

const accountPatchRequest = type({
    "+": "delete",
    "locale?": localeSchema,
    "readerMode?": "boolean",
    "sortByActive?": type.enumerated(...sortByValues),
    "sortByArchived?": type.enumerated(...sortByValues),
    "swipeActionLeft?": type.enumerated(...swipeActionValues),
    "swipeActionReaderUp?": type.enumerated(...readerSwipeActionValues),
    "swipeActionRight?": type.enumerated(...swipeActionValues)
});

const patchFieldErrors = {
    locale: "auth.invalidLocale",
    readerMode: "auth.invalidReaderMode",
    sortByActive: "auth.invalidSortBy",
    sortByArchived: "auth.invalidSortBy",
    swipeActionLeft: "auth.invalidSwipeAction",
    swipeActionReaderUp: "auth.invalidSwipeAction",
    swipeActionRight: "auth.invalidSwipeAction"
} as const;

type AccountPatchError = (typeof patchFieldErrors)[keyof typeof patchFieldErrors];

const parseAccountPreferences = (
    body: unknown
): { error: AccountPatchError } | { value: typeof accountPatchRequest.infer } => {
    const parsed = accountPatchRequest(body);

    if (!(parsed instanceof type.errors)) return { value: parsed };

    const field = parsed.issues
        .map((issue) => issue.path[0])
        .find(
            (path): path is keyof typeof patchFieldErrors =>
                typeof path === "string" && Object.hasOwn(patchFieldErrors, path)
        );

    return {
        error: field ? patchFieldErrors[field] : "auth.invalidSortBy"
    };
};

export { parseAccountPreferences };
