import { APIError, createAuthMiddleware, getSessionFromCtx, isAPIError } from "better-auth/api";
import { createSignUpUser, resolveSignUpUser, verifySignUp } from "./signUpUser";
import { db } from "../db";
import { eq } from "drizzle-orm";
import { getCurrentAdapter } from "@better-auth/core/context";
import { isSessionFresh } from "./passkey";
import { passkey } from "../db/auth-schema";
import { passkey as passkeyPlugin } from "@better-auth/passkey";
import { signUpContextMarker } from "./signUpContext";
import { type } from "arktype";

const authPasskeyPlugin = passkeyPlugin({
    registration: {
        afterVerification: async (contextData) => {
            if (contextData.context !== signUpContextMarker) return;

            const signUp = verifySignUp(contextData.ctx.body, contextData.ctx.request);
            const adapter = await getCurrentAdapter(contextData.ctx.context.adapter);

            return await createSignUpUser(adapter, contextData.user.id, signUp);
        },
        requireSession: false,
        resolveUser: ({ ctx }) => resolveSignUpUser(ctx.request)
    },
    rpName: "Tsundoko"
});

const passkeyGuardedPaths = new Set(["/passkey/generate-register-options", "/passkey/verify-registration"]);

// API keys may only be created or re-dated while the sign-in is fresh. This guard
// assumes the api-key plugin's enableSessionForAPIKeys stays disabled: it would
// otherwise fabricate a session with a current createdAt for key-authenticated
// requests, always passing the check below.
const apiKeyGuardedPaths = new Set(["/api-key/create", "/api-key/update"]);

const signUpVerifyBody = type({ createSession: "boolean = false" });

const authenticationResponse = type({
    response: {
        id: "string"
    }
});

const failGuard = (status: "BAD_REQUEST" | "FORBIDDEN" | "UNAUTHORIZED", code: string): never => {
    throw APIError.from(status, { code, message: code });
};

const isSignUpVerify = (body: unknown): boolean => {
    const parsed = signUpVerifyBody(body);

    return !(parsed instanceof type.errors) && parsed.createSession;
};

// Sensitive changes (passkeys, API keys) may only happen while the sign-in is fresh;
// sign-up has no session and is validated elsewhere.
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

            if (session && !isSessionFresh(new Date(session.session.createdAt))) {
                failGuard("FORBIDDEN", "token.reauthenticate");
            }
        }

        return;
    }

    if (!passkeyGuardedPaths.has(context.path)) return;

    const session = await getSessionFromCtx(context);

    if (!session) {
        const signUp =
            context.path === "/passkey/generate-register-options"
                ? Boolean(context.request && new URL(context.request.url).searchParams.has("context"))
                : isSignUpVerify(context.body);

        if (!signUp) {
            failGuard("UNAUTHORIZED", "passkey.reauthenticate");
        }

        return;
    }

    if (!isSessionFresh(new Date(session.session.createdAt))) {
        failGuard("FORBIDDEN", "passkey.reauthenticate");
    }
});

const recordPasskeyUsage = createAuthMiddleware(async (context) => {
    if (context.path !== "/passkey/verify-authentication" || isAPIError(context.context.returned)) return;

    const parsed = authenticationResponse(context.body);

    if (parsed instanceof type.errors) return;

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
