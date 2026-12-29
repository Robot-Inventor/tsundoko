import { type } from "arktype";

const tokenActions = ["read", "write", "delete"] as const;

const tokenPermissionLabelKeys = {
    delete: "settings.tokenPermissionDelete",
    read: "settings.tokenPermissionRead",
    write: "settings.tokenPermissionWrite"
} as const;

type TokenAction = (typeof tokenActions)[number];

const tokenPermissions = type({ bookmarks: type.enumerated(...tokenActions).array() });

type TokenPermissions = typeof tokenPermissions.infer;

const emptyPermissions = (): TokenPermissions => ({
    bookmarks: []
});

const normalizeTokenPermissions = (actions: TokenAction[]): TokenPermissions => {
    const selected = new Set(actions);

    if (selected.size) {
        selected.add("read");
    }

    return {
        bookmarks: tokenActions.filter((action) => selected.has(action))
    };
};

const toggleTokenAction = (actions: TokenAction[], action: TokenAction, checked: boolean): TokenAction[] => {
    const remaining = actions.filter((selected) => selected !== action);

    return checked ? [...remaining, action] : remaining;
};

const mcpScope = (action: TokenAction): string => `bookmarks:${action}`;

const permissionsToScopes = (permissions: TokenPermissions): string[] =>
    permissions.bookmarks.map((action) => mcpScope(action));

const scopesToPermissions = (scopes: string[]): TokenPermissions =>
    normalizeTokenPermissions(tokenActions.filter((action) => scopes.includes(mcpScope(action))));

const parseTokenPermissions = (value: unknown): TokenPermissions => {
    const parsed = tokenPermissions(value);

    return parsed instanceof type.errors ? emptyPermissions() : normalizeTokenPermissions(parsed.bookmarks);
};

const parseStoredTokenPermissions = (value: string | null): TokenPermissions => {
    if (value === null) return emptyPermissions();

    try {
        return parseTokenPermissions(JSON.parse(value));
    } catch {
        return emptyPermissions();
    }
};

const hasTokenPermission = (permissions: TokenPermissions, action: TokenAction): boolean =>
    permissions.bookmarks.includes(action);

export {
    hasTokenPermission,
    normalizeTokenPermissions,
    parseStoredTokenPermissions,
    parseTokenPermissions,
    permissionsToScopes,
    scopesToPermissions,
    type TokenAction,
    tokenActions,
    tokenPermissionLabelKeys,
    type TokenPermissions,
    tokenPermissions,
    toggleTokenAction
};
