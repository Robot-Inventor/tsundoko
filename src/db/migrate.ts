import { db } from "./index";
import { migrate } from "drizzle-orm/postgres-js/migrator";

const runMigrations = async (): Promise<void> => {
    await migrate(db, { migrationsFolder: "drizzle" });
};

export { runMigrations };
