import { SignUpPage } from "../components/SignUpPage";
import { authStateQuery } from "../lib/queries";
import { createFileRoute } from "@tanstack/react-router";
import { requireSignUpAvailable } from "../lib/routeGuards";
import { signInRedirectTarget } from "../lib/share";

const Route = createFileRoute("/_auth/signup")({
    beforeLoad: requireSignUpAvailable,
    component: SignUpPage,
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
