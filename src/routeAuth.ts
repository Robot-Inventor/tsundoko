import { type AuthState, getAuthState } from "./lib/authClient";
import { redirect } from "@tanstack/react-router";

const requireSignedIn = async (): Promise<void> => {
    const state = await getAuthState();

    if (!state.signedIn) {
        redirect({
            throw: true,
            to: state.needsSetup ? "/signup" : "/login"
        });
    }
};

const requireGuest = async (): Promise<AuthState> => {
    const state = await getAuthState();

    if (state.signedIn) {
        redirect({
            throw: true,
            to: "/"
        });
    }

    return state;
};

const requireSignupAvailable = async (): Promise<AuthState> => {
    const state = await requireGuest();

    if (!state.needsSetup && !state.signupEnabled) {
        redirect({
            throw: true,
            to: "/login"
        });
    }

    return state;
};

export { requireGuest, requireSignedIn, requireSignupAvailable };
