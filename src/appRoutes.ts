import { ArchivePage, HomePage, TagPage } from "./components/BookmarkListPage";
import { appLayoutRoute, requireSignedIn } from "./authRoutes";
import { parseReaderListSearch, readerContentQuery } from "./lib/readerData";
import { ReaderPage } from "./components/ReaderPage";
import { SettingsPage } from "./components/SettingsPage";
import { createRoute } from "@tanstack/react-router";
import { parseListSearch } from "./lib/search";
import { preloadAboveFoldImages } from "./lib/readerImages";
import { queryClient } from "./lib/client";

const homeRoute = createRoute({
    beforeLoad: requireSignedIn,
    component: HomePage,
    getParentRoute: () => appLayoutRoute,
    path: "/",
    validateSearch: parseListSearch
});

const archiveRoute = createRoute({
    beforeLoad: requireSignedIn,
    component: ArchivePage,
    getParentRoute: () => appLayoutRoute,
    path: "/archive",
    validateSearch: parseListSearch
});

const settingsRoute = createRoute({
    beforeLoad: requireSignedIn,
    component: SettingsPage,
    getParentRoute: () => appLayoutRoute,
    path: "/settings"
});

const tagRoute = createRoute({
    beforeLoad: requireSignedIn,
    component: TagPage,
    getParentRoute: () => appLayoutRoute,
    path: "/tags/$tag",
    validateSearch: parseListSearch
});

const readerRoute = createRoute({
    beforeLoad: requireSignedIn,
    component: ReaderPage,
    getParentRoute: () => appLayoutRoute,
    // Wait for above-the-fold images so their aspect ratio is reserved before the first paint.
    loader: async ({ params }) => {
        const content = await queryClient.query(readerContentQuery(params.bookmarkId));

        if (content?.content) {
            await preloadAboveFoldImages(content.content, content.url);
        }

        return content;
    },
    path: "/reader/$bookmarkId",
    validateSearch: parseReaderListSearch
});

export { archiveRoute, homeRoute, readerRoute, settingsRoute, tagRoute };
