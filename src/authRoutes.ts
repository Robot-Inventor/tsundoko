import { type AuthState, getAuthState } from "./lib/client";
import { createRoute, redirect } from "@tanstack/react-router";
import { AppLayout } from "./components/AppLayout";
import { AuthLayout } from "./components/AuthLayout";
import { LoginPage } from "./components/LoginPage";
import { SignupPage } from "./components/SignupPage";
import { loginRedirectTarget } from "./lib/share";
import { rootRoute } from "./rootRoute";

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

const loginRoute = createRoute({
    beforeLoad: requireGuest,
    component: LoginPage,
    getParentRoute: () => authLayoutRoute,
    loader: getAuthState,
    path: "/login",
    validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
        const target = loginRedirectTarget(search["redirect"]);

        return target
            ? {
                  redirect: target
              }
            : {};
    }
});

const signupRoute = createRoute({
    beforeLoad: requireSignupAvailable,
    component: SignupPage,
    getParentRoute: () => authLayoutRoute,
    loader: getAuthState,
    path: "/signup"
});

export { appLayoutRoute, authLayoutRoute, loginRoute, requireSignedIn, signupRoute };
