import {
    type TokenPermissions,
    normalizeTokenPermissions,
    parseStoredTokenPermissions,
    tokenPermissions
} from "./lib/account";
import { and, desc, eq } from "drizzle-orm";
import { apiError, httpStatus, orThrow, requestBodyLimit } from "./lib/http";
import type { AuthEnv } from "./authApi";
import { Hono } from "hono";
import { apikey } from "./db/auth-schema";
import { auth } from "./lib/auth";
import { db } from "./db";
import { isSessionFresh } from "./lib/passkey";
import { type } from "arktype";

const maxTokenNameLength = 32;
const maxTokenExpiryDays = 365;
const defaultTokenExpiryDays = 90;
const minimumTokenNameLength = 1;
const minimumTokenExpiryDays = 1;
const secondsPerDay = 86_400;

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

const tokenName = type("string.trim").to(
    type("string").atLeastLength(minimumTokenNameLength).atMostLength(maxTokenNameLength)
);

const createTokenRequest = type({
    expiresInDays: type("number.integer")
        .atLeast(minimumTokenExpiryDays)
        .atMost(maxTokenExpiryDays)
        .or("null")
        .default(defaultTokenExpiryDays),
    name: tokenName,
    permissions: tokenPermissions
});

const updateTokenRequest = type({
    name: tokenName,
    permissions: tokenPermissions
});

interface TokenRow {
    createdAt: Date;
    expiresAt: Date | null;
    id: string;
    lastRequest: Date | null;
    name: string | null;
    permissions: string | null;
    start: string | null;
}

const tokenResponse = (
    row: Omit<TokenRow, "permissions">,
    permissions: TokenPermissions
): {
    createdAt: string;
    expiresAt: string | null;
    id: string;
    lastRequest: string | null;
    name: string | null;
    permissions: TokenPermissions;
    start: string | null;
} => ({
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
            rows.map((row) => tokenResponse(row, parseStoredTokenPermissions(row.permissions))),
            httpStatus.ok
        );
    })
    .post("/api/tokens", requestBodyLimit("token.invalid"), async (context) => {
        if (!isSessionFresh(context.get("sessionStartedAt"))) {
            return context.json(apiError("token.reauthenticate"), httpStatus.forbidden);
        }

        const parsed = createTokenRequest(await context.req.json().catch(() => null));

        if (parsed instanceof type.errors) {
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
                ...tokenResponse(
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
    .patch("/api/tokens/:id", requestBodyLimit("token.invalid"), async (context) => {
        if (!isSessionFresh(context.get("sessionStartedAt"))) {
            return context.json(apiError("token.reauthenticate"), httpStatus.forbidden);
        }

        const parsed = updateTokenRequest(await context.req.json().catch(() => null));

        if (parsed instanceof type.errors) {
            return context.json(apiError("token.invalid"), httpStatus.badRequest);
        }

        const permissions = normalizeTokenPermissions(parsed.permissions.bookmarks);

        if (!permissions.bookmarks.length) {
            return context.json(apiError("token.invalid"), httpStatus.badRequest);
        }

        const [updated] = await orThrow("token.saveFailed", () =>
            db
                .update(apikey)
                .set({
                    name: parsed.name,
                    permissions: JSON.stringify(permissions),
                    updatedAt: new Date()
                })
                .where(
                    and(eq(apikey.id, context.req.param("id").trim()), eq(apikey.referenceId, context.get("userId")))
                )
                .returning({
                    createdAt: apikey.createdAt,
                    expiresAt: apikey.expiresAt,
                    id: apikey.id,
                    lastRequest: apikey.lastRequest,
                    name: apikey.name,
                    permissions: apikey.permissions,
                    start: apikey.start
                })
        );

        return updated
            ? context.json(tokenResponse(updated, permissions), httpStatus.ok)
            : context.json(apiError("token.notFound"), httpStatus.notFound);
    })
    .delete("/api/tokens/:id", async (context) => {
        const [deleted] = await orThrow("token.saveFailed", () =>
            db
                .delete(apikey)
                .where(
                    and(eq(apikey.id, context.req.param("id").trim()), eq(apikey.referenceId, context.get("userId")))
                )
                .returning({ id: apikey.id })
        );

        return deleted
            ? context.body(null, httpStatus.noContent)
            : context.json(apiError("token.notFound"), httpStatus.notFound);
    });

export { tokenApi };
