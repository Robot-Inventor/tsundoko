import { ReaderPage } from "./components/ReaderPage";
import { appLayoutRoute } from "./layoutRoutes";
import { createRoute } from "@tanstack/react-router";
import { loadReaderContent } from "./lib/readerContent";
import { parseReaderListSearch } from "./lib/readerListContext";
import { queryClient } from "./lib/queryClient";
import { queryKeys } from "./lib/queryKeys";
import { requireSignedIn } from "./routeAuth";

const readerRoute = createRoute({
    beforeLoad: requireSignedIn,
    component: ReaderPage,
    getParentRoute: () => appLayoutRoute,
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
