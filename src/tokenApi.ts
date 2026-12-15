import { type TokenPermissions, normalizeTokenPermissions, parseStoredTokenPermissions } from "./lib/tokenPermissions";
import { apiError, orThrow } from "./lib/apiError";
import { deleteTokenRow, listTokenRows } from "./tokenStore";
import type { AuthEnv } from "./authMiddleware";
import { Hono } from "hono";
import { auth } from "./lib/auth";
import { httpStatus } from "./lib/httpStatus";
import { isSessionFresh } from "./lib/passkeyPolicy";
import { parseTokenRequest } from "./tokenRequest";
import { requestBodyLimit } from "./lib/requestBodyLimit";

const secondsPerDay = 86_400;

interface TokenRow {
    createdAt: Date;
    expiresAt: Date | null;
    id: string;
    lastRequest: Date | null;
    name: string | null;
    start: string | null;
}

interface TokenResponse {
    createdAt: string;
    expiresAt: string | null;
    id: string;
    lastRequest: string | null;
    name: string | null;
    permissions: TokenPermissions;
    start: string | null;
}

const toTokenResponse = (row: TokenRow, permissions: TokenPermissions): TokenResponse => ({
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt?.toISOString() ?? null,
    id: row.id,
    lastRequest: row.lastRequest?.toISOString() ?? null,
    name: row.name,
    permissions,
    start: row.start
});

const tokenApi = new Hono<AuthEnv>()
    .get("/api/tokens", async (context) => {
        const rows = await orThrow("token.loadFailed", () => listTokenRows(context.get("userId")));

        return context.json(
            rows.map((row) => toTokenResponse(row, parseStoredTokenPermissions(row.permissions))),
            httpStatus.ok
        );
    })
    .post("/api/tokens", requestBodyLimit("token.invalid"), async (context) => {
        // Issuing tokens shares the passkey-editing policy: long-lived credentials may
        // only be created while the sign-in is fresh.
        if (!isSessionFresh(context.get("sessionStartedAt"))) {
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

        const created = await orThrow("token.saveFailed", () =>
            auth.api.createApiKey({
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
            })
        );

        return context.json(
            {
                ...toTokenResponse(
                    {
                        createdAt: created.createdAt,
                        expiresAt: created.expiresAt ?? null,
                        id: created.id,
                        lastRequest: null,
                        name: created.name ?? null,
                        start: created.start ?? null
                    },
                    permissions
                ),
                token: created.key
            },
            httpStatus.created
        );
    })
    .delete("/api/tokens/:id", async (context) => {
        const id = context.req.param("id").trim();
        const deleted = await orThrow("token.saveFailed", () => deleteTokenRow(id, context.get("userId")));

        return deleted
            ? context.body(null, httpStatus.noContent)
            : context.json(apiError("token.notFound"), httpStatus.notFound);
    });

export { tokenApi };
