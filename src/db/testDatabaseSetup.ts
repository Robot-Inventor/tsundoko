import { PostgreSqlContainer } from "@testcontainers/postgresql";
import type { TestProject } from "vitest/node";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

declare module "vitest" {
    interface ProvidedContext {
        testDatabase: { template: string; uri: string };
    }
}

export default async function setup(project: TestProject): Promise<() => Promise<void>> {
    const databaseUrl = process.env["TEST_DATABASE_URL"];
    const container = databaseUrl ? null : await new PostgreSqlContainer("pgvector/pgvector:pg16").start();
    const uri = container?.getConnectionUri() ?? databaseUrl ?? "";
    const template = "tsundoko_test_template";
    const admin = postgres(uri);
    let templateCreated = false;

    const teardown = async (): Promise<void> => {
        try {
            if (!container && templateCreated) {
                await admin`drop database ${admin(template)}`;
            }
        } finally {
            await admin.end();
            await container?.stop();
        }
    };

    try {
        const templateUri = new URL(uri);
        templateUri.pathname = `/${template}`;

        await admin`create database ${admin(template)}`;
        templateCreated = true;

        const client = postgres(templateUri.href);

        try {
            await migrate(drizzle(client), { migrationsFolder: "drizzle" });
        } finally {
            await client.end();
        }
    } catch (error) {
        await teardown();

        throw error;
    }

    project.provide("testDatabase", { template, uri });

    return teardown;
}
