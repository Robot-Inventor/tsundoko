import { expect, inject } from "vitest";
import { createHash } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

const containerTimeoutMs = 120_000;

interface TestDatabase {
    client: ReturnType<typeof postgres>;
    connectionUri: string;
    database: ReturnType<typeof drizzle>;
}

const createTestDatabase = async (template = "template1"): Promise<string> => {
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

const startTestDatabase = async (): Promise<TestDatabase> => {
    const connectionUri = await createTestDatabase(inject("testDatabase").template);
    const client = postgres(connectionUri);

    return {
        client,
        connectionUri,
        database: drizzle(client)
    };
};

export { containerTimeoutMs, createTestDatabase, startTestDatabase, type TestDatabase };
