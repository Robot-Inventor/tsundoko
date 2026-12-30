import { TagPage } from "../components/BookmarkListPage";
import { createFileRoute } from "@tanstack/react-router";
import { parseListSearch } from "../lib/search";
import { prefetchBookmarkList } from "../lib/queries";
import { requireSignedIn } from "../lib/routeGuards";

const Route = createFileRoute("/_app/tags/$tag")({
    beforeLoad: requireSignedIn,
    component: TagPage,
    loader: async ({ context, deps, params }) => {
        await prefetchBookmarkList({
            queryClient: context.queryClient,
            scope: "active",
            search: deps,
            tag: params.tag
        });
    },
    loaderDeps: ({ search }) => search,
    validateSearch: parseListSearch
});

export { Route };
