import { type SignUpInfo, readSignUpTokenFromRequest } from "./signUpToken";
import { emailTaken, signUpAllowed } from "./signUpPolicy";
import { APIError } from "better-auth/api";
import type { DBTransactionAdapter } from "@better-auth/core/db/adapter";
import { env } from "../env";
import { type } from "arktype";

const registrationBody = type({ createSession: "boolean" });

const uniqueViolationCode = "23505";

const guardExpiresAt = new Date("9999-12-31T00:00:00.000Z");

const failSignUp: (status: APIError["status"], code: string) => never = (status, code) => {
    throw APIError.from(status, { code, message: code });
};

const isUniqueViolation = (error: unknown): boolean =>
    typeof error === "object" && error !== null && "code" in error && error.code === uniqueViolationCode;

const requireSignUp = (request: Request | undefined): SignUpInfo => {
    const signUp = readSignUpTokenFromRequest(request);

    if (!signUp) {
        failSignUp("BAD_REQUEST", "auth.signUpExpired");
    }

    return signUp;
};

const resolveSignUpUser = (request: Request | undefined): { displayName: string; id: string; name: string } => {
    const signUp = requireSignUp(request);

    return {
        displayName: signUp.name,
        id: crypto.randomUUID(),
        name: signUp.email
    };
};

const verifySignUp = (body: unknown, request: Request | undefined): SignUpInfo => {
    const parsed = registrationBody(body);

    if (parsed instanceof type.errors || !parsed.createSession) {
        failSignUp("BAD_REQUEST", "auth.passkeyRegistrationFailed");
    }

    return requireSignUp(request);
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

const createSignUpUser = async (
    adapter: DBTransactionAdapter,
    userId: string,
    signUp: SignUpInfo
): Promise<{ userId: string }> => {
    if (!(await signUpAllowed())) {
        failSignUp("FORBIDDEN", "auth.signUpClosed");
    }

    if (await emailTaken(signUp.email)) {
        failSignUp("CONFLICT", "auth.emailTaken");
    }

    if (!env.ENABLE_SIGNUP) {
        await createRecord(
            adapter,
            {
                data: {
                    createdAt: new Date(),
                    expiresAt: guardExpiresAt,
                    identifier: "initial-signup-guard",
                    updatedAt: new Date(),
                    value: userId
                },
                model: "verification"
            },
            () => failSignUp("FORBIDDEN", "auth.signUpClosed")
        );
    }

    const now = new Date();

    await createRecord(
        adapter,
        {
            data: {
                createdAt: now,
                email: signUp.email,
                emailVerified: false,
                id: userId,
                locale: signUp.locale,
                name: signUp.name,
                updatedAt: now
            },
            forceAllowId: true,
            model: "user"
        },
        () => failSignUp("CONFLICT", "auth.emailTaken")
    );

    return {
        userId
    };
};

export { createSignUpUser, resolveSignUpUser, verifySignUp };
