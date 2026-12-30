import { type AuthState, authStateQuery, sessionQuery } from "./queries";
import type { QueryClient } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";

interface GuardContext {
    context: {
        queryClient: QueryClient;
    };
}

const readAuthState = ({ context }: GuardContext): Promise<AuthState> =>
    context.queryClient.query({ ...authStateQuery, staleTime: "static" });

const requireSignedIn = async ({ context }: GuardContext): Promise<void> => {
    const signedIn = await context.queryClient.query({ ...sessionQuery, staleTime: "static" });

    if (signedIn) return;

    const state = await readAuthState({ context });

    redirect({ throw: true, to: state.needsSetup ? "/signup" : "/signin" });
};

const requireGuest = async (input: GuardContext): Promise<AuthState> => {
    const state = await readAuthState(input);

    if (state.signedIn) {
        redirect({ throw: true, to: "/" });
    }

    return state;
};

const requireSignUpAvailable = async (input: GuardContext): Promise<AuthState> => {
    const state = await requireGuest(input);

    if (!state.needsSetup && !state.signUpEnabled) {
        redirect({ throw: true, to: "/signin" });
    }

    return state;
};

export { type GuardContext, requireGuest, requireSignedIn, requireSignUpAvailable };
