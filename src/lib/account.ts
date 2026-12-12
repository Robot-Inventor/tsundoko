import { type Locale, isLocale } from "./locale";
import { type SortBy, parseSortBy } from "./bookmarkSort";
import { type SwipeAction, defaultSwipeActions, parseSwipeAction } from "./swipeActions";
import { db } from "../db";
import { eq } from "drizzle-orm";
import { getGravatarUrl } from "./gravatar";
import { getPasskeyEditingDeadline } from "./passkeyPolicy";
import { user } from "../db/auth-schema";

interface AccountSummary {
    avatarUrl: string;
    email: string;
    name: string;
}

interface Account extends AccountSummary {
    passkeyEditableUntil: string;
    sessionRevocableUntil: string;
    locale: Locale;
    readerMode: boolean;
    sortByActive: SortBy;
    sortByArchived: SortBy;
    swipeActionLeft: SwipeAction;
    swipeActionRight: SwipeAction;
}

const readAccount = async (userId: string, sessionStartedAt: Date): Promise<Account | null> => {
    const [row] = await db
        .select({
            email: user.email,
            image: user.image,
            locale: user.locale,
            name: user.name,
            readerMode: user.readerMode,
            sortByActive: user.sortByActive,
            sortByArchived: user.sortByArchived,
            swipeActionLeft: user.swipeActionLeft,
            swipeActionRight: user.swipeActionRight
        })
        .from(user)
        .where(eq(user.id, userId));

    if (!row) {
        return null;
    }

    return {
        avatarUrl: row.image ?? (await getGravatarUrl(row.email)),
        email: row.email,
        locale: isLocale(row.locale) ? row.locale : "en",
        name: row.name,
        passkeyEditableUntil: getPasskeyEditingDeadline(sessionStartedAt).toISOString(),
        readerMode: row.readerMode,
        sessionRevocableUntil: getPasskeyEditingDeadline(sessionStartedAt).toISOString(),
        sortByActive: parseSortBy(row.sortByActive),
        sortByArchived: parseSortBy(row.sortByArchived),
        swipeActionLeft: parseSwipeAction(row.swipeActionLeft, defaultSwipeActions.left),
        swipeActionRight: parseSwipeAction(row.swipeActionRight, defaultSwipeActions.right)
    };
};

export { type Account, readAccount };
