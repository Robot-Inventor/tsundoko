import { appLayoutRoute, authLayoutRoute } from "./layoutRoutes";
import { archiveRoute, homeRoute, settingsRoute, tagRoute } from "./bookmarkRoutes";
import { loginRoute, signupRoute } from "./authRoutes";
import { parseSearch, stringifySearch } from "./lib/searchParams";
import {
    prepareReaderSurfaceCapture,
    rememberLeftLocation,
    revertReaderSurfaceCapture,
    shouldCapReaderPane,
    syncReaderScrolledMark
} from "./lib/readerTransition";
import { createRouter } from "@tanstack/react-router";
import { readerRoute } from "./readerRoute";
import { rootRoute } from "./rootRoute";
import { setUnauthorizedHandler } from "./lib/authFetch";
import { shareRoute } from "./shareRoute";

const routeTree = rootRoute.addChildren([
    appLayoutRoute.addChildren([archiveRoute, homeRoute, readerRoute, settingsRoute, shareRoute, tagRoute]),
    authLayoutRoute.addChildren([loginRoute, signupRoute])
]);

const isReaderPath = (pathname: string): boolean => pathname.startsWith("/reader/");

const router = createRouter({
    // Browser back/forward cannot pass viewTransition per navigation.
    defaultViewTransition: {
        types: (changeInfo) => {
            const fromReader = changeInfo.fromLocation ? isReaderPath(changeInfo.fromLocation.pathname) : null;
            const toReader = isReaderPath(changeInfo.toLocation.pathname);
            // oxlint-disable-next-line no-underscore-dangle -- Match TanStack Router's history key.
            const fromKey = changeInfo.fromLocation?.state.__TSR_key ?? changeInfo.fromLocation?.href;

            if (fromKey) {
                rememberLeftLocation(fromKey);
            }

            // oxlint-disable-next-line no-underscore-dangle -- Match TanStack Router's history key.
            const toKey = changeInfo.toLocation.state.__TSR_key ?? changeInfo.toLocation.href;
            document.documentElement.toggleAttribute("data-reader-cap", !toReader || shouldCapReaderPane(toKey));
            if (fromReader === null || fromReader === toReader) return false;

            return fromReader && prepareReaderSurfaceCapture() ? ["reader-close-scrolled"] : [];
        }
    },
    getScrollRestorationKey: (location) =>
        // oxlint-disable-next-line no-underscore-dangle -- Match TanStack Router's default history key.
        location.state.restoredListScrollKey ?? location.state.__TSR_key ?? location.href,
    parseSearch,
    routeTree,
    scrollRestoration: true,
    stringifySearch
});

// onLoad is the first point after the old view has been captured.
router.subscribe("onLoad", revertReaderSurfaceCapture);

// Scroll events arrive too late for the new capture; onRendered runs after scroll restoration.
router.subscribe("onRendered", syncReaderScrolledMark);

setUnauthorizedHandler(() => {
    void router.invalidate();
});

declare module "@tanstack/react-router" {
    interface HistoryState {
        pendingShareId?: string | undefined;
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
