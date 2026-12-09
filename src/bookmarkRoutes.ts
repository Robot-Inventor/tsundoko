import { ArchivePage, HomePage, TagPage } from "./components/BookmarkListPage";
import { SettingsPage } from "./components/SettingsPage";
import { appLayoutRoute } from "./layoutRoutes";
import { createRoute } from "@tanstack/react-router";
import { parseListSearch } from "./lib/searchQuery";
import { requireSignedIn } from "./routeAuth";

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

export { archiveRoute, homeRoute, settingsRoute, tagRoute };
