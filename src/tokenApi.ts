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

const maxTokenNameLength = 32;
const maxTokenExpiryDays = 365;
const defaultTokenExpiryDays = 90;
const minimumTokenNameLength = 1;
const minimumTokenExpiryDays = 1;

const createTokenRequest = type({
    expiresInDays: type("number.integer")
        .atLeast(minimumTokenExpiryDays)
        .atMost(maxTokenExpiryDays)
        .or("null")
        .default(defaultTokenExpiryDays),
    name: type("string.trim").to(type("string").atLeastLength(minimumTokenNameLength).atMostLength(maxTokenNameLength)),
    permissions: tokenPermissions
});

type ParsedTokenRequest = typeof createTokenRequest.infer;

const parseTokenRequest = (body: unknown): ParsedTokenRequest | null => {
    const parsed = createTokenRequest(body);

    return parsed instanceof type.errors ? null : parsed;
};

const secondsPerDay = 86_400;

interface TokenResponse {
    createdAt: string;
    expiresAt: string | null;
    id: string;
    lastRequest: string | null;
    name: string | null;
    permissions: TokenPermissions;
    start: string | null;
}

const toTokenResponse = (row: Omit<TokenRow, "permissions">, permissions: TokenPermissions): TokenResponse => ({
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
