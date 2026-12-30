import { accountQuery, tagsQuery } from "../lib/queries";
import { AppLayout } from "../components/AppLayout";
import { createFileRoute } from "@tanstack/react-router";

const Route = createFileRoute("/_app")({
    component: AppLayout,
    loader: async ({ context }) => {
        await Promise.all([
            context.queryClient.query(accountQuery).catch(() => null),
            context.queryClient.query(tagsQuery).catch(() => null)
        ]);
    }
});

export { Route };
