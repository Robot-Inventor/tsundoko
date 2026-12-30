import { AuthLayout } from "../components/AuthLayout";
import { createFileRoute } from "@tanstack/react-router";

const Route = createFileRoute("/_auth")({
    component: AuthLayout
});

export { Route };
