import { deleteOtherSessionRows, deleteSessionRow, listSessionRows } from "./sessionStore";
import { getPasskeyEditingDeadline, isPasskeyEditingAllowed } from "./lib/passkeyPolicy";
import type { AuthEnv } from "./authMiddleware";
import { Hono } from "hono";
import { apiError } from "./lib/apiError";
import { httpStatus } from "./lib/httpStatus";

const sessionApi = new Hono<AuthEnv>()
    .get("/api/sessions", async (context) => {
        context.header("Cache-Control", "no-store");

        try {
            const rows = await listSessionRows(context.get("userId"));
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
        } catch {
            return context.json(apiError("session.loadFailed"), httpStatus.internalServerError);
        }
    })
    .delete("/api/sessions/others", async (context) => {
        context.header("Cache-Control", "no-store");

        // Revoking sessions shares the passkey-editing policy: both may only happen
        // while the sign-in is fresh.
        if (!isPasskeyEditingAllowed(getPasskeyEditingDeadline(context.get("sessionStartedAt")))) {
            return context.json(apiError("session.reauthenticate"), httpStatus.forbidden);
        }

        try {
            await deleteOtherSessionRows(context.get("userId"), context.get("sessionToken"));

            return context.body(null, httpStatus.noContent);
        } catch {
            return context.json(apiError("session.revokeFailed"), httpStatus.internalServerError);
        }
    })
    .delete("/api/sessions/:id", async (context) => {
        context.header("Cache-Control", "no-store");

        if (!isPasskeyEditingAllowed(getPasskeyEditingDeadline(context.get("sessionStartedAt")))) {
            return context.json(apiError("session.reauthenticate"), httpStatus.forbidden);
        }

        try {
            const deletedId = await deleteSessionRow(context.get("userId"), context.req.param("id"));

            if (deletedId === null) {
                return context.json(apiError("session.notFound"), httpStatus.notFound);
            }

            return context.body(null, httpStatus.noContent);
        } catch {
            return context.json(apiError("session.revokeFailed"), httpStatus.internalServerError);
        }
    });

export { sessionApi };
