import { type Context, Hono } from "hono";
import { type PasskeySummary, isSessionFresh, resolvePasskeyName } from "./lib/passkey";
import { and, desc, eq, gt, ne, sql } from "drizzle-orm";
import { apiError, httpStatus, orThrow } from "./lib/http";
import { passkey, session } from "./db/auth-schema";
import type { AuthEnv } from "./authApi";
import { db } from "./db";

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

const staleSessionResponse = (context: Context<AuthEnv>): Response | null =>
    isSessionFresh(context.get("sessionStartedAt"))
        ? null
        : context.json(apiError("session.reauthenticate"), httpStatus.forbidden);

const sessionApi = new Hono<AuthEnv>()
    .get("/api/sessions", async (context) => {
        const rows = await orThrow("session.loadFailed", () => listSessionRows(context.get("userId")));
        const currentToken = context.get("sessionToken");

        return context.json(
            rows.map((row) => ({
                createdAt: row.createdAt.toISOString(),
                current: row.token === currentToken,
                id: row.id,
                ipAddress: row.ipAddress,
                updatedAt: row.updatedAt.toISOString(),
                userAgent: row.userAgent
            })),
            httpStatus.ok
        );
    })
    .delete("/api/sessions/others", async (context) => {
        const stale = staleSessionResponse(context);

        if (stale) {
            return stale;
        }

        await orThrow("session.revokeFailed", () =>
            deleteOtherSessionRows(context.get("userId"), context.get("sessionToken"))
        );

        return context.body(null, httpStatus.noContent);
    })
    .delete("/api/sessions/:id", async (context) => {
        const stale = staleSessionResponse(context);

        if (stale) {
            return stale;
        }

        const deletedId = await orThrow("session.revokeFailed", () =>
            deleteSessionRow(context.get("userId"), context.req.param("id"))
        );

        if (deletedId === null) {
            return context.json(apiError("session.notFound"), httpStatus.notFound);
        }

        return context.body(null, httpStatus.noContent);
    });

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

const passkeyApi = new Hono<AuthEnv>()
    .get("/api/passkeys", async (context) =>
        context.json(await listPasskeySummaries(context.get("userId")), httpStatus.ok)
    )
    .delete("/api/passkeys/:id", async (context) => {
        if (!isSessionFresh(context.get("sessionStartedAt"))) {
            return context.json(apiError("passkey.reauthenticate"), httpStatus.forbidden);
        }

        const result = await deletePasskey(context.get("userId"), context.req.param("id"));

        if (result === "last") {
            return context.json(apiError("passkey.deleteLast"), httpStatus.badRequest);
        }

        if (result === "not-found") {
            return context.json(apiError("passkey.notFound"), httpStatus.notFound);
        }

        return context.body(null, httpStatus.noContent);
    });

export { passkeyApi, sessionApi };
