import { ReaderPage } from "./components/ReaderPage";
import { appLayoutRoute } from "./layoutRoutes";
import { createRoute } from "@tanstack/react-router";
import { loadReaderContent } from "./lib/readerContent";
import { parseReaderListSearch } from "./lib/readerListContext";
import { preloadAboveFoldImages } from "./lib/readerImages";
import { queryClient } from "./lib/queryClient";
import { queryKeys } from "./lib/queryKeys";
import { requireSignedIn } from "./routeAuth";

const readerRoute = createRoute({
    beforeLoad: requireSignedIn,
    component: ReaderPage,
    getParentRoute: () => appLayoutRoute,
    // Wait for above-the-fold images so their aspect ratio is reserved before the first paint.
    loader: async ({ params }) => {
        const content = await queryClient.query({
            queryFn: () => loadReaderContent(params.bookmarkId),
            queryKey: queryKeys.bookmarkContent(params.bookmarkId),
            staleTime: "static"
        });

        if (content?.content) {
            await preloadAboveFoldImages(content.content, content.url);
        }

        return content;
    },
    path: "/reader/$bookmarkId",
    validateSearch: parseReaderListSearch
});

export { readerRoute };
