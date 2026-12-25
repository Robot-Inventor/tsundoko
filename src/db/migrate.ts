import { db } from "./index";
import { migrate } from "drizzle-orm/postgres-js/migrator";

const runMigrations = (): Promise<void> => migrate(db, { migrationsFolder: "drizzle" });

export { runMigrations };
