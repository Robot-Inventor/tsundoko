import { appLayoutRoute, authLayoutRoute } from "./layoutRoutes";
import { archiveRoute, homeRoute, settingsRoute, tagRoute } from "./bookmarkRoutes";
import { loginRoute, signupRoute } from "./authRoutes";
import {
    prepareReaderSurfaceCapture,
    revertReaderSurfaceCapture,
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
    // Browser back/forward cannot pass viewTransition per navigation, so the default decides:
    // only navigations crossing between the reader and the list animate. Browsers without
    // :active-view-transition-type support cannot skip and animate every navigation instead.
    defaultViewTransition: {
        types: (changeInfo) => {
            const fromReader = changeInfo.fromLocation ? isReaderPath(changeInfo.fromLocation.pathname) : null;
            const toReader = isReaderPath(changeInfo.toLocation.pathname);
            if (fromReader === null || fromReader === toReader) return false;

            // Closing from a scrolled reader: give the pane a viewport-anchored capture so its
            // surface still shrinks into the card, and type the transition so CSS can dim the
            // incoming list on mobile, where the card has no background of its own. This runs
            // synchronously before the router captures the old state.
            return fromReader && prepareReaderSurfaceCapture() ? ["reader-close-scrolled"] : [];
        }
    },
    getScrollRestorationKey: (location) =>
        // oxlint-disable-next-line no-underscore-dangle -- Match TanStack Router's default history key.
        location.state.restoredListScrollKey ?? location.state.__TSR_key ?? location.href,
    routeTree,
    scrollRestoration: true
});

// The close preparation in the types callback must survive until the transition captured the old
// state; onLoad is emitted inside the router's update callback, the first point guaranteed to run
// after that capture. Plain navigations emit it too, reverting any preparation that ended up unused.
router.subscribe("onLoad", revertReaderSurfaceCapture);

// The router scrolls the new page inside the update callback, but the scroll events reflecting that
// only dispatch after the transition captured the new state. Its own restoration subscriber runs
// first (registered by the Router constructor), so syncing the reader's scroll mark here sees the
// final scroll position in time for the capture.
router.subscribe("onRendered", syncReaderScrolledMark);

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
