import { type Context, Hono } from "hono";
import { apiError, orThrow } from "./lib/apiError";
import { deleteOtherSessionRows, deleteSessionRow, listSessionRows } from "./sessionStore";
import type { AuthEnv } from "./authMiddleware";
import { httpStatus } from "./lib/httpStatus";
import { isSessionFresh } from "./lib/passkeyPolicy";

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

export { sessionApi };
