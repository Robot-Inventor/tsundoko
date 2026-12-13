import { localeSchema } from "./lib/locale";
import { sortByValues } from "./lib/bookmarkSort";
import { swipeActionValues } from "./lib/swipeActions";
import { type } from "arktype";

const accountPatchRequest = type({
    "+": "delete",
    "locale?": localeSchema,
    "readerMode?": "boolean",
    "sortByActive?": type.enumerated(...sortByValues),
    "sortByArchived?": type.enumerated(...sortByValues),
    "swipeActionLeft?": type.enumerated(...swipeActionValues),
    "swipeActionRight?": type.enumerated(...swipeActionValues)
});

type AccountPatchError =
    | "auth.invalidLocale"
    | "auth.invalidReaderMode"
    | "auth.invalidSortBy"
    | "auth.invalidSwipeAction";

const patchFieldErrors = {
    locale: "auth.invalidLocale",
    readerMode: "auth.invalidReaderMode",
    sortByActive: "auth.invalidSortBy",
    sortByArchived: "auth.invalidSortBy",
    swipeActionLeft: "auth.invalidSwipeAction",
    swipeActionRight: "auth.invalidSwipeAction"
} as const satisfies Record<string, AccountPatchError>;

const parseAccountPreferences = (
    body: unknown
): { error: AccountPatchError } | { value: typeof accountPatchRequest.infer } => {
    const parsed = accountPatchRequest(body);

    if (!(parsed instanceof type.errors)) {
        return {
            value: parsed
        };
    }

    for (const issue of parsed.issues) {
        const [field] = issue.path;

        if (typeof field === "string" && Object.hasOwn(patchFieldErrors, field)) {
            return {
                error: patchFieldErrors[field as keyof typeof patchFieldErrors]
            };
        }
    }

    return {
        error: "auth.invalidSortBy"
    };
};

export { parseAccountPreferences };
