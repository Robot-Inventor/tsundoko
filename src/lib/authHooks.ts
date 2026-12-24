import { APIError, createAuthMiddleware, getSessionFromCtx, isAPIError } from "better-auth/api";
import { createSignupUser, resolveSignupUser, verifySignup } from "./signupUser";
import { db } from "../db";
import { eq } from "drizzle-orm";
import { getCurrentAdapter } from "@better-auth/core/context";
import { isSessionFresh } from "./passkey";
import { passkey } from "../db/auth-schema";
import { passkey as passkeyPlugin } from "@better-auth/passkey";
import { signupContextMarker } from "./signupContext";
import { type } from "arktype";

const authPasskeyPlugin = passkeyPlugin({
    registration: {
        afterVerification: async (contextData) => {
            if (contextData.context !== signupContextMarker) {
                return;
            }

            const signup = verifySignup(contextData.ctx.body, contextData.ctx.request);
            const adapter = await getCurrentAdapter(contextData.ctx.context.adapter);

            return await createSignupUser(adapter, contextData.user.id, signup);
        },
        requireSession: false,
        resolveUser: ({ ctx }) => resolveSignupUser(ctx.request)
    },
    rpName: "Tsundoko"
});

const passkeyGuardedPaths = new Set(["/passkey/generate-register-options", "/passkey/verify-registration"]);

// API keys may only be created or re-dated while the sign-in is fresh. This guard
// assumes the api-key plugin's enableSessionForAPIKeys stays disabled: it would
// otherwise fabricate a session with a current createdAt for key-authenticated
// requests, always passing the check below.
const apiKeyGuardedPaths = new Set(["/api-key/create", "/api-key/update"]);

const signupVerifyBody = type({ createSession: "boolean = false" });

const authenticationResponse = type({
    response: {
        id: "string"
    }
});

const failGuard = (status: "BAD_REQUEST" | "FORBIDDEN" | "UNAUTHORIZED", code: string): never => {
    throw APIError.from(status, { code, message: code });
};

const isFreshSession = (session: { session: { createdAt: Date } }): boolean =>
    isSessionFresh(new Date(session.session.createdAt));

const hasSignupContext = (request: Request | undefined): boolean =>
    request ? new URL(request.url).searchParams.has("context") : false;

const isSignupVerify = (body: unknown): boolean => {
    const parsed = signupVerifyBody(body);

    return !(parsed instanceof type.errors) && parsed.createSession;
};

// Sensitive changes (passkeys, API keys) may only happen while the sign-in is fresh;
// signup has no session and is validated elsewhere.
const guardSensitiveChanges = createAuthMiddleware(async (context) => {
    if (context.path === "/passkey/delete-passkey") {
        failGuard("BAD_REQUEST", "auth.passkeyDeleteUnavailable");
    }

    if (apiKeyGuardedPaths.has(context.path)) {
        // Server-side callers enforce the policy in their own routes; without this
        // exemption the internal auth.api.createApiKey call, which carries no session,
        // would be rejected.
        if (context.request) {
            const session = await getSessionFromCtx(context);

            if (session && !isFreshSession(session)) {
                failGuard("FORBIDDEN", "token.reauthenticate");
            }
        }

        return;
    }

    if (!passkeyGuardedPaths.has(context.path)) {
        return;
    }

    const session = await getSessionFromCtx(context);

    if (!session) {
        const signup =
            context.path === "/passkey/generate-register-options"
                ? hasSignupContext(context.request)
                : isSignupVerify(context.body);

        if (!signup) {
            failGuard("UNAUTHORIZED", "passkey.reauthenticate");
        }

        return;
    }

    if (!isFreshSession(session)) {
        failGuard("FORBIDDEN", "passkey.reauthenticate");
    }
});

const recordPasskeyUsage = createAuthMiddleware(async (context) => {
    if (context.path !== "/passkey/verify-authentication" || isAPIError(context.context.returned)) {
        return;
    }

    const parsed = authenticationResponse(context.body);

    if (parsed instanceof type.errors) {
        return;
    }

    try {
        await db.update(passkey).set({ lastUsedAt: new Date() }).where(eq(passkey.credentialID, parsed.response.id));
    } catch {
        // The sign-in already succeeded; a bookkeeping failure must not turn it into an error.
    }
});

const authHooks = {
    after: recordPasskeyUsage,
    before: guardSensitiveChanges
} as const;

export { authHooks, authPasskeyPlugin };
