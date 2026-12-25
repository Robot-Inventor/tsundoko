import { expect, it } from "vitest";
import {
    normalizeTokenPermissions,
    parseStoredTokenPermissions,
    permissionsToScopes,
    scopesToPermissions
} from "./tokenPermissions";

it.each([
    ["adds read whenever another permission is selected", ["delete"], ["read", "delete"]],
    ["keeps an empty selection empty", [], []]
] as const)("%s", (_name, actions, expected) => {
    expect(normalizeTokenPermissions([...actions])).toEqual({ bookmarks: expected });
});

it("round-trips permissions through scopes", () => {
    const permissions = normalizeTokenPermissions(["read", "write"]);

    expect(scopesToPermissions(permissionsToScopes(permissions))).toEqual(permissions);
});

it("grants nothing for unreadable stored data", () => {
    expect(parseStoredTokenPermissions("not json")).toEqual({ bookmarks: [] });
    expect(parseStoredTokenPermissions('{"bookmarks":["admin"]}')).toEqual({ bookmarks: [] });
    expect(parseStoredTokenPermissions(null)).toEqual({ bookmarks: [] });
});
