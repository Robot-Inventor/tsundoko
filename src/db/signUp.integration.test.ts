import { describe, expect, it, vi } from "vitest";
import { user, verification } from "./auth-schema";
import { setupTestDatabase } from "./testDatabase";

const getDatabase = setupTestDatabase([]);

describe("initial sign-up", () => {
    it("allows only one claim", async () => {
        const database = getDatabase();
        const guard = {
            expiresAt: new Date("9999-12-31T00:00:00.000Z"),
            identifier: "initial-signup-guard",
            value: "claim"
        } as const;

        await database.insert(verification).values({ ...guard, id: crypto.randomUUID() });

        await expect(database.insert(verification).values({ ...guard, id: crypto.randomUUID() })).rejects.toThrow();
    });

    it("allows the first account only, unless sign-ups are enabled", async () => {
        const { signUpAllowed } = await import("../lib/signUpPolicy");

        expect(await signUpAllowed()).toBe(true);

        await getDatabase().insert(user).values({
            email: "a@example.com",
            id: "user-a",
            name: "A"
        });

        expect(await signUpAllowed()).toBe(false);

        vi.stubEnv("ENABLE_SIGNUP", "true");
        vi.resetModules();
        const reloaded = await import("../lib/signUpPolicy");

        expect(await reloaded.signUpAllowed()).toBe(true);
    });
});
