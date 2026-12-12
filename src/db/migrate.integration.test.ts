import { describe, expect, it } from "vitest";
import { readdir } from "node:fs/promises";
import { setupTestDatabase } from "./testDatabase";

const migrationTestTimeoutMs = 15_000;
const migrationDirectory = new URL("../../drizzle/", import.meta.url);

const getDatabase = setupTestDatabase("empty");

const countAppliedMigrations = async (): Promise<number> => {
    const [row] = await getDatabase().$client<Array<{ count: number }>>`
        select count(*)::int as count from drizzle.__drizzle_migrations
    `;

    return row.count;
};

describe("startup migrations", () => {
    it(
        "creates the schema on an empty database and can run again",
        async () => {
            const { runMigrations } = await import("./migrate");
            const migrationCount = (await readdir(migrationDirectory)).filter((name) => name.endsWith(".sql")).length;

            await runMigrations();

            const [table] = await getDatabase().$client<Array<{ name: string | null }>>`
                select to_regclass('public.bookmarks') as name
            `;

            expect(table.name).toBe("bookmarks");
            expect(await countAppliedMigrations()).toBe(migrationCount);

            await runMigrations();

            expect(await countAppliedMigrations()).toBe(migrationCount);
        },
        migrationTestTimeoutMs
    );
});
