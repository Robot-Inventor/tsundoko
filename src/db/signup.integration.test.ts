import { describe, expect, it, vi } from "vitest";
import { user, verification } from "./auth-schema";
import { setupTestDatabase } from "./testDatabase";

const getDatabase = setupTestDatabase([]);

describe("initial signup", () => {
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

    it("allows the first account only, unless signups are enabled", async () => {
        const { signupAllowed } = await import("../lib/signupPolicy");

        expect(await signupAllowed()).toBe(true);

        await getDatabase().insert(user).values({
            createdAt: new Date(),
            email: "a@example.com",
            id: "user-a",
            name: "A",
            updatedAt: new Date()
        });

        expect(await signupAllowed()).toBe(false);

        vi.stubEnv("ENABLE_SIGNUP", "true");
        vi.resetModules();
        const reloaded = await import("../lib/signupPolicy");

        expect(await reloaded.signupAllowed()).toBe(true);
    });
});
