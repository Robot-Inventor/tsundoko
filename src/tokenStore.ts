import { and, desc, eq } from "drizzle-orm";
import { apikey } from "./db/auth-schema";
import { db } from "./db";

interface TokenRow {
    createdAt: Date;
    expiresAt: Date | null;
    id: string;
    lastRequest: Date | null;
    name: string | null;
    permissions: string | null;
    start: string | null;
}

const listTokenRows = async (userId: string): Promise<TokenRow[]> =>
    db
        .select({
            createdAt: apikey.createdAt,
            expiresAt: apikey.expiresAt,
            id: apikey.id,
            lastRequest: apikey.lastRequest,
            name: apikey.name,
            permissions: apikey.permissions,
            start: apikey.start
        })
        .from(apikey)
        .where(eq(apikey.referenceId, userId))
        .orderBy(desc(apikey.createdAt));

const deleteTokenRow = async (id: string, userId: string): Promise<string | null> => {
    const [deleted] = await db
        .delete(apikey)
        .where(and(eq(apikey.id, id), eq(apikey.referenceId, userId)))
        .returning({ id: apikey.id });

    return deleted?.id ?? null;
};

export { deleteTokenRow, listTokenRows };
