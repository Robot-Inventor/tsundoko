import { type Locale, isLocale } from "./i18n";
import { type SortBy, parseSortBy } from "./bookmark";
import { type SwipeAction, defaultSwipeActions, parseSwipeAction } from "./swipeActions";
import {
    type TokenAction,
    type TokenPermissions,
    hasTokenPermission,
    normalizeTokenPermissions,
    parseStoredTokenPermissions,
    parseTokenPermissions,
    permissionsToScopes,
    scopesToPermissions,
    tokenPermissions
} from "./tokenPermissions";
import { db } from "../db";
import { eq } from "drizzle-orm";
import { getGravatarUrl } from "./imageCache";
import { getPasskeyEditingDeadline } from "./passkey";
import { user } from "../db/auth-schema";

interface AccountSummary {
    avatarUrl: string;
    email: string;
    name: string;
}

interface Account extends AccountSummary {
    passkeyEditableUntil: string;
    sessionRevocableUntil: string;
    tokenCreatableUntil: string;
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

    const sensitiveActionsDeadline = getPasskeyEditingDeadline(sessionStartedAt).toISOString();

    return {
        avatarUrl: row.image ?? (await getGravatarUrl(row.email)),
        email: row.email,
        locale: isLocale(row.locale) ? row.locale : "en",
        name: row.name,
        passkeyEditableUntil: sensitiveActionsDeadline,
        readerMode: row.readerMode,
        sessionRevocableUntil: sensitiveActionsDeadline,
        sortByActive: parseSortBy(row.sortByActive),
        sortByArchived: parseSortBy(row.sortByArchived),
        swipeActionLeft: parseSwipeAction(row.swipeActionLeft, defaultSwipeActions.left),
        swipeActionRight: parseSwipeAction(row.swipeActionRight, defaultSwipeActions.right),
        tokenCreatableUntil: sensitiveActionsDeadline
    };
};

export {
    type Account,
    hasTokenPermission,
    normalizeTokenPermissions,
    parseStoredTokenPermissions,
    parseTokenPermissions,
    permissionsToScopes,
    readAccount,
    scopesToPermissions,
    type TokenAction,
    type TokenPermissions,
    tokenPermissions
};
