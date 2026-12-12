import { and, desc, eq, gt, ne } from "drizzle-orm";
import { db } from "./db";
import { session } from "./db/auth-schema";

interface SessionRow {
    createdAt: Date;
    id: string;
    ipAddress: string | null;
    token: string;
    updatedAt: Date;
    userAgent: string | null;
}

// Expired rows are hidden: Better Auth only deletes a session row when its token is presented
// again, so abandoned devices would otherwise be listed as active forever.
const listSessionRows = async (userId: string): Promise<SessionRow[]> =>
    db
        .select({
            createdAt: session.createdAt,
            id: session.id,
            ipAddress: session.ipAddress,
            token: session.token,
            updatedAt: session.updatedAt,
            userAgent: session.userAgent
        })
        .from(session)
        .where(and(eq(session.userId, userId), gt(session.expiresAt, new Date())))
        .orderBy(desc(session.updatedAt));

const deleteSessionRow = async (userId: string, id: string): Promise<string | null> => {
    const [deleted] = await db
        .delete(session)
        .where(and(eq(session.id, id), eq(session.userId, userId)))
        .returning({ id: session.id });

    return deleted?.id ?? null;
};

const deleteOtherSessionRows = async (userId: string, currentToken: string): Promise<void> => {
    await db.delete(session).where(and(eq(session.userId, userId), ne(session.token, currentToken)));
};

export { deleteOtherSessionRows, deleteSessionRow, listSessionRows };
