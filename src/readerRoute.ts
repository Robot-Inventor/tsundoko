import { ReaderPage } from "./components/ReaderPage";
import { createRoute } from "@tanstack/react-router";
import { loadReaderContent } from "./lib/readerContent";
import { parseReaderListSearch } from "./lib/readerListContext";
import { queryClient } from "./lib/queryClient";
import { queryKeys } from "./lib/queryKeys";
import { requireSignedIn } from "./routeAuth";
import { rootRoute } from "./rootRoute";

const readerRoute = createRoute({
    beforeLoad: requireSignedIn,
    component: ReaderPage,
    getParentRoute: () => rootRoute,
    loader: ({ params }) =>
        queryClient.query({
            queryFn: () => loadReaderContent(params.bookmarkId),
            queryKey: queryKeys.bookmarkContent(params.bookmarkId),
            staleTime: "static"
        }),
    path: "/reader/$bookmarkId",
    validateSearch: parseReaderListSearch
});

export { readerRoute };
