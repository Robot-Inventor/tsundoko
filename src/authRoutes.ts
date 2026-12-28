import { type AuthState, getAuthState } from "./lib/client";
import { createRoute, redirect } from "@tanstack/react-router";
import { AppLayout } from "./components/AppLayout";
import { AuthLayout } from "./components/AuthLayout";
import { SignInPage } from "./components/SignInPage";
import { SignUpPage } from "./components/SignUpPage";
import { rootRoute } from "./rootRoute";
import { signInRedirectTarget } from "./lib/share";

const appLayoutRoute = createRoute({
    component: AppLayout,
    getParentRoute: () => rootRoute,
    id: "app"
});

const authLayoutRoute = createRoute({
    component: AuthLayout,
    getParentRoute: () => rootRoute,
    id: "auth"
});

const requireSignedIn = async (): Promise<void> => {
    const state = await getAuthState();

    if (!state.signedIn) {
        redirect({ throw: true, to: state.needsSetup ? "/signup" : "/signin" });
    }
};

const requireGuest = async (): Promise<AuthState> => {
    const state = await getAuthState();

    if (state.signedIn) {
        redirect({ throw: true, to: "/" });
    }

    return state;
};

const requireSignUpAvailable = async (): Promise<AuthState> => {
    const state = await requireGuest();

    if (!state.needsSetup && !state.signUpEnabled) {
        redirect({ throw: true, to: "/signin" });
    }

    return state;
};

const signInRoute = createRoute({
    beforeLoad: requireGuest,
    component: SignInPage,
    getParentRoute: () => authLayoutRoute,
    loader: getAuthState,
    path: "/signin",
    validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
        const target = signInRedirectTarget(search["redirect"]);

        if (!target) return {};

        return {
            redirect: target
        };
    }
});

const signUpRoute = createRoute({
    beforeLoad: requireSignUpAvailable,
    component: SignUpPage,
    getParentRoute: () => authLayoutRoute,
    loader: getAuthState,
    path: "/signup"
});

export { appLayoutRoute, authLayoutRoute, requireSignedIn, signInRoute, signUpRoute };
