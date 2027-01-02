import { type Locale, isLocale } from "./i18n";
import {
    type ReaderSwipeAction,
    type SwipeAction,
    defaultReaderSwipeAction,
    defaultSwipeActions,
    parseReaderSwipeAction,
    parseSwipeAction
} from "./swipeActions";
import { type SortBy, parseSortBy } from "./bookmark";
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

interface Account {
    avatarUrl: string;
    email: string;
    locale: Locale;
    name: string;
    passkeyEditableUntil: string;
    readerMode: boolean;
    sessionRevocableUntil: string;
    sortByActive: SortBy;
    sortByArchived: SortBy;
    swipeActionLeft: SwipeAction;
    swipeActionReaderUp: ReaderSwipeAction;
    swipeActionRight: SwipeAction;
    tokenCreatableUntil: string;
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
            swipeActionReaderUp: user.swipeActionReaderUp,
            swipeActionRight: user.swipeActionRight
        })
        .from(user)
        .where(eq(user.id, userId));

    if (!row) return null;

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
        swipeActionReaderUp: parseReaderSwipeAction(row.swipeActionReaderUp, defaultReaderSwipeAction),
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
