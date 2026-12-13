import { describe, expect, it } from "vitest";
import { parseAccountPreferences } from "./accountPreferences";

describe("parseAccountPreferences", () => {
    it("returns the validated patch without undeclared keys", () => {
        expect(parseAccountPreferences({ locale: "ja", unknown: 1 })).toEqual({
            value: {
                locale: "ja"
            }
        });
    });

    it("blames the invalid field even when a valid locale is present", () => {
        expect(parseAccountPreferences({ locale: "ja", sortByActive: "unknown" })).toEqual({
            error: "auth.invalidSortBy"
        });
    });

    it("reports the swipe action field and falls back for a non-object body", () => {
        expect(parseAccountPreferences({ swipeActionLeft: "open" })).toEqual({
            error: "auth.invalidSwipeAction"
        });

        expect(parseAccountPreferences(null)).toEqual({
            error: "auth.invalidSortBy"
        });
    });
});
