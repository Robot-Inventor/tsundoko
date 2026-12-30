import { SignInPage } from "../components/SignInPage";
import { authStateQuery } from "../lib/queries";
import { createFileRoute } from "@tanstack/react-router";
import { requireGuest } from "../lib/routeGuards";
import { signInRedirectTarget } from "../lib/share";

const Route = createFileRoute("/_auth/signin")({
    beforeLoad: requireGuest,
    component: SignInPage,
    loader: ({ context }) => context.queryClient.query({ ...authStateQuery, staleTime: "static" }),
    validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
        const target = signInRedirectTarget(search["redirect"]);

        if (!target) return {};

        return {
            redirect: target
        };
    }
});

export { Route };
