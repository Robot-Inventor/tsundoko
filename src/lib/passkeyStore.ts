import { and, desc, eq, sql } from "drizzle-orm";
import type { PasskeySummary } from "./passkey";
import { db } from "../db";
import { passkey } from "../db/auth-schema";
import { resolvePasskeyName } from "./passkeyPolicy";

type DeletePasskeyResult = "deleted" | "last" | "not-found";

const lastPasskeyCount = 1;

const listPasskeySummaries = async (userId: string): Promise<PasskeySummary[]> => {
    const rows = await db
        .select({
            aaguid: passkey.aaguid,
            createdAt: passkey.createdAt,
            id: passkey.id,
            lastUsedAt: passkey.lastUsedAt,
            name: passkey.name
        })
        .from(passkey)
        .where(eq(passkey.userId, userId))
        .orderBy(desc(passkey.createdAt));

    return rows.map((row) => ({
        createdAt: row.createdAt?.toISOString() ?? null,
        id: row.id,
        lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
        name: resolvePasskeyName(row.name, row.aaguid)
    }));
};

const deletePasskey = async (userId: string, id: string): Promise<DeletePasskeyResult> =>
    db.transaction(async (transaction) => {
        await transaction.execute(sql`select id from "user" where id = ${userId} for update`);

        const owned = await transaction.select({ id: passkey.id }).from(passkey).where(eq(passkey.userId, userId));

        if (!owned.some((row) => row.id === id)) {
            return "not-found";
        }

        if (owned.length <= lastPasskeyCount) {
            return "last";
        }

        await transaction.delete(passkey).where(and(eq(passkey.id, id), eq(passkey.userId, userId)));

        return "deleted";
    });

export { deletePasskey, listPasskeySummaries };
