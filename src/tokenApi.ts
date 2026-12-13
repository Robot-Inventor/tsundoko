import { deleteTokenRow, listTokenRows } from "./tokenStore";
import { getPasskeyEditingDeadline, isPasskeyEditingAllowed } from "./lib/passkeyPolicy";
import { normalizeTokenPermissions, parseStoredTokenPermissions } from "./lib/tokenPermissions";
import type { AuthEnv } from "./authMiddleware";
import { Hono } from "hono";
import { apiError } from "./lib/apiError";
import { auth } from "./lib/auth";
import { httpStatus } from "./lib/httpStatus";
import { parseTokenRequest } from "./tokenRequest";
import { requestBodyLimit } from "./lib/requestBodyLimit";

const secondsPerDay = 86_400;

const tokenApi = new Hono<AuthEnv>()
    .get("/api/tokens", async (context) => {
        context.header("Cache-Control", "no-store");

        try {
            const rows = await listTokenRows(context.get("userId"));

            return context.json(
                rows.map((row) => ({
                    createdAt: row.createdAt.toISOString(),
                    expiresAt: row.expiresAt?.toISOString() ?? null,
                    id: row.id,
                    lastRequest: row.lastRequest?.toISOString() ?? null,
                    name: row.name,
                    permissions: parseStoredTokenPermissions(row.permissions),
                    start: row.start
                })),
                httpStatus.ok
            );
        } catch {
            return context.json(apiError("token.loadFailed"), httpStatus.internalServerError);
        }
    })
    .post("/api/tokens", requestBodyLimit("token.invalid"), async (context) => {
        context.header("Cache-Control", "no-store");

        // Issuing tokens shares the passkey-editing policy: long-lived credentials may
        // only be created while the sign-in is fresh.
        if (!isPasskeyEditingAllowed(getPasskeyEditingDeadline(context.get("sessionStartedAt")))) {
            return context.json(apiError("token.reauthenticate"), httpStatus.forbidden);
        }

        const parsed = parseTokenRequest(await context.req.json().catch(() => null));

        if (parsed === null) {
            return context.json(apiError("token.invalid"), httpStatus.badRequest);
        }

        const permissions = normalizeTokenPermissions(parsed.permissions.bookmarks);

        if (!permissions.bookmarks.length) {
            return context.json(apiError("token.invalid"), httpStatus.badRequest);
        }

        try {
            const created = await auth.api.createApiKey({
                body: {
                    ...(parsed.expiresInDays === null
                        ? {}
                        : {
                              expiresIn: parsed.expiresInDays * secondsPerDay
                          }),
                    name: parsed.name,
                    permissions: {
                        bookmarks: permissions.bookmarks
                    },
                    userId: context.get("userId")
                }
            });

            return context.json(
                {
                    createdAt: created.createdAt.toISOString(),
                    expiresAt: created.expiresAt?.toISOString() ?? null,
                    id: created.id,
                    lastRequest: null,
                    name: created.name,
                    permissions,
                    start: created.start ?? null,
                    token: created.key
                },
                httpStatus.created
            );
        } catch {
            return context.json(apiError("token.saveFailed"), httpStatus.internalServerError);
        }
    })
    .delete("/api/tokens/:id", async (context) => {
        context.header("Cache-Control", "no-store");
        const id = context.req.param("id").trim();

        try {
            const deleted = await deleteTokenRow(id, context.get("userId"));

            return deleted
                ? context.body(null, httpStatus.noContent)
                : context.json(apiError("token.notFound"), httpStatus.notFound);
        } catch {
            return context.json(apiError("token.saveFailed"), httpStatus.internalServerError);
        }
    });

export { tokenApi };
