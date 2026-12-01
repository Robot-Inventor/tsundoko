import { APIError, createAuthMiddleware, getSessionFromCtx, isAPIError } from "better-auth/api";
import { getPasskeyEditingDeadline, isPasskeyEditingAllowed } from "./passkeyPolicy";
import { db } from "../db";
import { eq } from "drizzle-orm";
import { passkey } from "../db/auth-schema";
import { type } from "arktype";

const guardedPaths = new Set(["/passkey/generate-register-options", "/passkey/verify-registration"]);

const signupVerifyBody = type({ createSession: "boolean = false" });

const authenticationResponse = type({
    response: {
        id: "string"
    }
});

const failPasskey = (status: "BAD_REQUEST" | "FORBIDDEN" | "UNAUTHORIZED", code: string): never => {
    throw APIError.from(status, { code, message: code });
};

const hasSignupContext = (request: Request | undefined): boolean =>
    request ? new URL(request.url).searchParams.has("context") : false;

const isSignupVerify = (body: unknown): boolean => {
    const parsed = signupVerifyBody(body);

    return !(parsed instanceof type.errors) && parsed.createSession;
};

// Passkeys may only change while the sign-in is fresh; signup has no session and is validated elsewhere.
const guardPasskeyChanges = createAuthMiddleware(async (context) => {
    if (context.path === "/passkey/delete-passkey") {
        failPasskey("BAD_REQUEST", "auth.passkeyDeleteUnavailable");
    }

    if (!guardedPaths.has(context.path)) {
        return;
    }

    const session = await getSessionFromCtx(context);

    if (!session) {
        const signup =
            context.path === "/passkey/generate-register-options"
                ? hasSignupContext(context.request)
                : isSignupVerify(context.body);

        if (!signup) {
            failPasskey("UNAUTHORIZED", "passkey.reauthenticate");
        }

        return;
    }

    if (!isPasskeyEditingAllowed(getPasskeyEditingDeadline(new Date(session.session.createdAt)))) {
        failPasskey("FORBIDDEN", "passkey.reauthenticate");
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
    before: guardPasskeyChanges
} as const;

export { authHooks };
