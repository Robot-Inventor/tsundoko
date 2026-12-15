import { type SignupInfo, readSignupTokenFromRequest } from "./signupToken";
import { emailTaken, signupAllowed } from "./signupPolicy";
import { APIError } from "better-auth/api";
import type { DBTransactionAdapter } from "@better-auth/core/db/adapter";
import { env } from "../env";
import { type } from "arktype";

const invalidSignupCode = "auth.signupExpired";
const setupGuardIdentifier = "initial-signup-guard";
const uniqueViolationCode = "23505";
const registrationBody = type({ createSession: "boolean" });

const guardExpiresAt = new Date("9999-12-31T00:00:00.000Z");

const failSignup: (status: APIError["status"], code: string) => never = (status, code) => {
    throw APIError.from(status, { code, message: code });
};

const isUniqueViolation = (error: unknown): boolean =>
    typeof error === "object" && error !== null && "code" in error && error.code === uniqueViolationCode;

const requireSignup = (request: Request | undefined): SignupInfo => {
    const signup = readSignupTokenFromRequest(request);

    if (!signup) {
        failSignup("BAD_REQUEST", invalidSignupCode);
    }

    return signup;
};

const resolveSignupUser = (request: Request | undefined): { displayName: string; id: string; name: string } => {
    const signup = requireSignup(request);

    return {
        displayName: signup.name,
        id: crypto.randomUUID(),
        name: signup.email
    };
};

const verifySignup = (body: unknown, request: Request | undefined): SignupInfo => {
    const parsed = registrationBody(body);

    if (parsed instanceof type.errors || !parsed.createSession) {
        failSignup("BAD_REQUEST", "auth.passkeyRegistrationFailed");
    }

    return requireSignup(request);
};

const createRecord = async (
    adapter: DBTransactionAdapter,
    create: Parameters<DBTransactionAdapter["create"]>[number],
    onConflict: () => never
): Promise<void> => {
    try {
        await adapter.create(create);
    } catch (error) {
        if (isUniqueViolation(error)) {
            onConflict();
        }

        throw error;
    }
};

const createSignupUser = async (
    adapter: DBTransactionAdapter,
    userId: string,
    signup: SignupInfo
): Promise<{ userId: string }> => {
    if (!(await signupAllowed())) {
        failSignup("FORBIDDEN", "auth.signupClosed");
    }

    if (await emailTaken(signup.email)) {
        failSignup("CONFLICT", "auth.emailTaken");
    }

    if (!env.ENABLE_SIGNUP) {
        await createRecord(
            adapter,
            {
                data: {
                    createdAt: new Date(),
                    expiresAt: guardExpiresAt,
                    identifier: setupGuardIdentifier,
                    updatedAt: new Date(),
                    value: userId
                },
                model: "verification"
            },
            () => failSignup("FORBIDDEN", "auth.signupClosed")
        );
    }

    const now = new Date();

    await createRecord(
        adapter,
        {
            data: {
                createdAt: now,
                email: signup.email,
                emailVerified: false,
                id: userId,
                locale: signup.locale,
                name: signup.name,
                updatedAt: now
            },
            forceAllowId: true,
            model: "user"
        },
        () => failSignup("CONFLICT", "auth.emailTaken")
    );

    return {
        userId
    };
};

export { createSignupUser, resolveSignupUser, verifySignup };
