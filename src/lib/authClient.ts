import { createAuthClient } from "better-auth/react";
import { invalidatePendingShares } from "./pendingShare";
import { passkeyClient } from "@better-auth/passkey/client";
import { queryClient } from "./queryClient";
import { queryKeys } from "./queryKeys";
import { type } from "arktype";

const authClient = createAuthClient({
    plugins: [passkeyClient()]
});

const authStatus = type({
    needsSetup: "boolean",
    signupEnabled: "boolean"
});

type AuthStatus = typeof authStatus.infer;

interface AuthState extends AuthStatus {
    signedIn: boolean;
}

const loadAuthState = async (): Promise<AuthState> => {
    const response = await fetch("/api/auth/status");

    if (!response.ok) {
        throw new Error("Could not load the authentication state.");
    }

    const status = authStatus(await response.json());

    if (status instanceof type.errors) {
        throw new Error("Could not load the authentication state.");
    }

    const session = await authClient.getSession();

    return {
        needsSetup: status.needsSetup,
        signedIn: Boolean(session.data?.session),
        signupEnabled: status.signupEnabled
    };
};

const getAuthState = (): Promise<AuthState> =>
    queryClient.query({
        queryFn: loadAuthState,
        queryKey: queryKeys.auth
    });

const clearAuthState = (): void => {
    queryClient.clear();
};

const signOut = async (): Promise<void> => {
    await authClient.signOut();
    clearAuthState();
    invalidatePendingShares();
};

export { type AuthState, authClient, clearAuthState, getAuthState, signOut };
