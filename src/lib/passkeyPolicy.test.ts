import { expect, it } from "vitest";
import { getPasskeyEditingDeadline, isPasskeyEditingAllowed, resolvePasskeyName } from "./passkey";

const googleAaguid = "ea9b8d66-4d01-1d21-3ce4-b6b48cb575d4";
const anonymousAaguid = "00000000-0000-0000-0000-000000000000";

const deadline = getPasskeyEditingDeadline(new Date("2026-01-01T00:00:00.000Z"));

it.each([
    ["自宅のPC", googleAaguid, "自宅のPC"],
    [null, googleAaguid.toUpperCase(), "Google Password Manager"],
    [null, anonymousAaguid, "Passkey"],
    ["  ", null, "Passkey"]
])("resolvePasskeyName resolves %s with AAGUID %s", (name, aaguid, expected) => {
    expect(resolvePasskeyName(name, aaguid)).toBe(expected);
});

it("passkey editing closes after fifteen minutes", () => {
    expect(deadline.toISOString()).toBe("2026-01-01T00:15:00.000Z");
});

it.each([
    ["allows changes just before the deadline", "2026-01-01T00:14:59.000Z", true],
    ["rejects changes at the deadline", "2026-01-01T00:15:00.000Z", false],
    ["rejects changes after the deadline", "2026-01-01T00:20:00.000Z", false]
])("passkey editing %s", (description, time, allowed) => {
    expect(isPasskeyEditingAllowed(deadline, new Date(time))).toBe(allowed);
});
