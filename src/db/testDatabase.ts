import { expect, inject } from "vitest";
import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

const migrationDirectory = new URL("../../drizzle/", import.meta.url);
const containerTimeoutMs = 120_000;

interface TestDatabase {
    client: ReturnType<typeof postgres>;
    connectionUri: string;
    database: ReturnType<typeof drizzle>;
}

const createTestDatabase = async (): Promise<string> => {
    const { testPath } = expect.getState();

    if (!testPath) {
        throw new Error("Cannot create a test database outside a test file.");
    }

    const name = `suite_${createHash("sha256").update(testPath).digest("base64url")}`;
    const uri = new URL(inject("testDatabaseUri"));
    const admin = postgres(uri.href);

    try {
        await admin`drop database if exists ${admin(name)} with (force)`;
        await admin`create database ${admin(name)}`;
    } finally {
        await admin.end();
    }

    uri.pathname = `/${name}`;

    return uri.href;
};

const startTestDatabase = async (): Promise<TestDatabase> => {
    const connectionUri = await createTestDatabase();
    const client = postgres(connectionUri);
    const files = (await readdir(migrationDirectory)).filter((name) => name.endsWith(".sql")).sort();
    const statements = await Promise.all(
        files.map(async (file) => {
            const sql = await readFile(new URL(file, migrationDirectory), "utf8");

            return sql.split("--> statement-breakpoint").filter((statement) => statement.trim());
        })
    );

    await statements
        .flat()
        .reduce<Promise<unknown>>(
            (previous, statement) => previous.then(() => client.unsafe(statement)),
            Promise.resolve()
        );

    return {
        client,
        connectionUri,
        database: drizzle(client)
    };
};

export { containerTimeoutMs, createTestDatabase, startTestDatabase, type TestDatabase };
