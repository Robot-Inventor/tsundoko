import { ArchivePage, HomePage, TagPage } from "./components/BookmarkListPage";
import { SettingsPage } from "./components/SettingsPage";
import { createRoute } from "@tanstack/react-router";
import { parseListSearch } from "./lib/searchQuery";
import { requireSignedIn } from "./routeAuth";
import { rootRoute } from "./rootRoute";

const homeRoute = createRoute({
    beforeLoad: requireSignedIn,
    component: HomePage,
    getParentRoute: () => rootRoute,
    path: "/",
    validateSearch: parseListSearch
});

const archiveRoute = createRoute({
    beforeLoad: requireSignedIn,
    component: ArchivePage,
    getParentRoute: () => rootRoute,
    path: "/archive",
    validateSearch: parseListSearch
});

const settingsRoute = createRoute({
    beforeLoad: requireSignedIn,
    component: SettingsPage,
    getParentRoute: () => rootRoute,
    path: "/settings"
});

const tagRoute = createRoute({
    beforeLoad: requireSignedIn,
    component: TagPage,
    getParentRoute: () => rootRoute,
    path: "/tags/$tag",
    validateSearch: parseListSearch
});

export { archiveRoute, homeRoute, settingsRoute, tagRoute };
