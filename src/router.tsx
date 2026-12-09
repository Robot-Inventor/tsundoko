import { appLayoutRoute, authLayoutRoute } from "./layoutRoutes";
import { archiveRoute, homeRoute, settingsRoute, tagRoute } from "./bookmarkRoutes";
import { loginRoute, signupRoute } from "./authRoutes";
import { createRouter } from "@tanstack/react-router";
import { readerRoute } from "./readerRoute";
import { rootRoute } from "./rootRoute";
import { setUnauthorizedHandler } from "./lib/authFetch";
import { shareRoute } from "./shareRoute";

const routeTree = rootRoute.addChildren([
    appLayoutRoute.addChildren([
        archiveRoute,
        homeRoute,
        readerRoute,
        settingsRoute,
        shareRoute,
        tagRoute
    ]),
    authLayoutRoute.addChildren([loginRoute, signupRoute])
]);

const isReaderPath = (pathname: string): boolean => pathname.startsWith("/reader/");

const router = createRouter({
    // Browser back/forward cannot pass viewTransition per navigation, so the default decides:
    // only navigations crossing between the reader and the list animate. Browsers without
    // :active-view-transition-type support cannot skip and animate every navigation instead.
    defaultViewTransition: {
        types: (changeInfo) => {
            const fromReader = changeInfo.fromLocation ? isReaderPath(changeInfo.fromLocation.pathname) : null;

            return fromReader !== null && fromReader !== isReaderPath(changeInfo.toLocation.pathname) ? [] : false;
        }
    },
    getScrollRestorationKey: (location) =>
        // oxlint-disable-next-line no-underscore-dangle -- Match TanStack Router's default history key.
        location.state.restoredListScrollKey ?? location.state.__TSR_key ?? location.href,
    routeTree,
    scrollRestoration: true
});

setUnauthorizedHandler(() => {
    void router.invalidate();
});

declare module "@tanstack/react-router" {
    interface HistoryState {
        readerSourceScrollKey?: string | undefined;
        readerSourceGridOffset?: number | undefined;
        readerSourceScrollY?: number | undefined;
        restoredListScrollKey?: string | undefined;
        restoredListScrollY?: number | undefined;
    }

    interface Register {
        router: typeof router;
    }
}

export { router };
