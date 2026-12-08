import { requireGuest, requireSignupAvailable } from "./routeAuth";
import { LoginPage } from "./components/LoginPage";
import { SignupPage } from "./components/SignupPage";
import { createRoute } from "@tanstack/react-router";
import { getAuthState } from "./lib/authClient";
import { isLoginRedirect } from "./lib/loginRedirect";
import { rootRoute } from "./rootRoute";

const loginRoute = createRoute({
    beforeLoad: requireGuest,
    component: LoginPage,
    getParentRoute: () => rootRoute,
    loader: getAuthState,
    path: "/login",
    validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
        const target = search["redirect"];

        return isLoginRedirect(target)
            ? {
                  redirect: target
              }
            : {};
    }
});

const signupRoute = createRoute({
    beforeLoad: requireSignupAvailable,
    component: SignupPage,
    getParentRoute: () => rootRoute,
    loader: getAuthState,
    path: "/signup"
});

export { loginRoute, signupRoute };
