import { type PostgresJsDatabase, drizzle } from "drizzle-orm/postgres-js";
import { afterAll, beforeAll, expect, inject, vi } from "vitest";
import { createHash } from "node:crypto";
import postgres from "postgres";
import { user } from "./auth-schema";

const containerTimeoutMs = 120_000;

const createTestDatabase = async (template: string): Promise<string> => {
    const { testPath } = expect.getState();

    if (!testPath) {
        throw new Error("Cannot create a test database outside a test file.");
    }

    const name = `suite_${createHash("sha256").update(testPath).digest("base64url")}`;
    const uri = new URL(inject("testDatabase").uri);
    const admin = postgres(uri.href);

    try {
        await admin`drop database if exists ${admin(name)} with (force)`;
        await admin`create database ${admin(name)} template ${admin(template)}`;
    } finally {
        await admin.end();
    }

    uri.pathname = `/${name}`;

    return uri.href;
};

type TestDatabase = PostgresJsDatabase & { $client: postgres.Sql };

const setupTestDatabase = (users: string[] | "empty"): (() => TestDatabase) => {
    let database: TestDatabase | null = null;

    beforeAll(async () => {
        const template = users === "empty" ? "template1" : inject("testDatabase").template;
        const connectionUri = await createTestDatabase(template);
        database = drizzle(postgres(connectionUri));

        if (users !== "empty" && users.length) {
            await database.insert(user).values(
                users.map((id) => ({
                    createdAt: new Date(),
                    email: `${id}@example.com`,
                    id,
                    name: id,
                    updatedAt: new Date()
                }))
            );
        }

        process.env["BETTER_AUTH_SECRET"] = "test-secret-at-least-thirty-two-characters";
        process.env["BETTER_AUTH_URL"] = "http://localhost:3300";
        process.env["DATABASE_URL"] = connectionUri;
        delete process.env["EMBEDDING_API_KEY"];
        process.env["ENABLE_SIGNUP"] = "false";

        vi.resetModules();
    }, containerTimeoutMs);

    afterAll(async () => {
        await database?.$client.end();
    });

    return () => {
        if (!database) throw new Error("Test database is not ready.");

        return database;
    };
};

export { setupTestDatabase };
