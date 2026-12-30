import { ArchivePage } from "../components/BookmarkListPage";
import { createFileRoute } from "@tanstack/react-router";
import { parseListSearch } from "../lib/search";
import { prefetchBookmarkList } from "../lib/queries";
import { requireSignedIn } from "../lib/routeGuards";

const Route = createFileRoute("/_app/archive")({
    beforeLoad: requireSignedIn,
    component: ArchivePage,
    loader: async ({ context, deps }) => {
        await prefetchBookmarkList({
            queryClient: context.queryClient,
            scope: "archived",
            search: deps
        });
    },
    loaderDeps: ({ search }) => search,
    validateSearch: parseListSearch
});

export { Route };
