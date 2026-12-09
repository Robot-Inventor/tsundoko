import { AppLayout } from "./components/AppLayout";
import { AuthLayout } from "./components/AuthLayout";
import { createRoute } from "@tanstack/react-router";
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

export { appLayoutRoute, authLayoutRoute };
