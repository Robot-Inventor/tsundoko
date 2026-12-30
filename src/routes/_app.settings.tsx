import { passkeysQuery, sessionsQuery, tokensQuery } from "../lib/queries";
import { SettingsPage } from "../components/SettingsPage";
import { createFileRoute } from "@tanstack/react-router";
import { requireSignedIn } from "../lib/routeGuards";

const Route = createFileRoute("/_app/settings")({
    beforeLoad: requireSignedIn,
    component: SettingsPage,
    loader: async ({ context }) => {
        await Promise.all([
            context.queryClient.query(passkeysQuery).catch(() => null),
            context.queryClient.query(sessionsQuery).catch(() => null),
            context.queryClient.query(tokensQuery).catch(() => null)
        ]);
    }
});

export { Route };
