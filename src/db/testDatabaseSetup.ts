import { PostgreSqlContainer } from "@testcontainers/postgresql";
import type { TestProject } from "vitest/node";

declare module "vitest" {
    interface ProvidedContext {
        testDatabaseUri: string;
    }
}

export default async function setup(project: TestProject): Promise<() => Promise<void>> {
    const container = await new PostgreSqlContainer("pgvector/pgvector:pg16").start();
    project.provide("testDatabaseUri", container.getConnectionUri());

    return async () => {
        await container.stop();
    };
}
