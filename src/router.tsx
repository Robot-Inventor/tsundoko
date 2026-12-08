// oxlint-disable import/max-dependencies -- The route tree lives in one module.

import { ArchivePage, HomePage, TagPage } from "./components/BookmarkListPage";
import { type AuthState, getAuthState } from "./lib/authClient";
import {
    type ShareRequest,
    type SharedContent,
    extractSharedUrls,
    isExternalReferrer,
    isInternalShare,
    pickSharedContent
} from "./lib/shareTarget";
import { createRootRoute, createRoute, createRouter, redirect } from "@tanstack/react-router";
import { savePendingShare, takePendingShare } from "./lib/pendingShare";
import { LoginPage } from "./components/LoginPage";
import { ReaderPage } from "./components/ReaderPage";
import { RootComponent } from "./components/RootComponent";
import { SettingsPage } from "./components/SettingsPage";
import { SharePage } from "./components/SharePage";
import { SignupPage } from "./components/SignupPage";
import { isLoginRedirect } from "./lib/loginRedirect";
import { loadReaderContent } from "./lib/readerContent";
import { parseListSearch } from "./lib/searchQuery";
import { parseReaderListSearch } from "./lib/readerListContext";
import { queryClient } from "./lib/queryClient";
import { queryKeys } from "./lib/queryKeys";
import { setUnauthorizedHandler } from "./lib/authFetch";

const rootRoute = createRootRoute({
    component: RootComponent
});

const requireSignedIn = async (): Promise<void> => {
    const state = await getAuthState();

    if (!state.signedIn) {
        redirect({
            throw: true,
            to: state.needsSetup ? "/signup" : "/login"
        });
    }
};

const requireGuest = async (): Promise<AuthState> => {
    const state = await getAuthState();

    if (state.signedIn) {
        redirect({
            throw: true,
            to: "/"
        });
    }

    return state;
};

const requireSignupAvailable = async (): Promise<AuthState> => {
    const state = await requireGuest();

    if (!state.needsSetup && !state.signupEnabled) {
        redirect({
            throw: true,
            to: "/login"
        });
    }

    return state;
};

interface ShareSearch extends SharedContent {
    confirm?: string;
    tags?: string | undefined;
}

const shareSearch = (search: Record<string, unknown>): ShareSearch => {
    const content: ShareSearch = pickSharedContent(search);

    if (search["confirm"] === "1") {
        content.confirm = "1";
    }

    if (typeof search["tags"] === "string" && search["tags"]) {
        content.tags = search["tags"];
    }

    return content;
};

const requiresShareConfirmation = (search: ShareSearch): boolean =>
    search.confirm === "1" || isExternalReferrer(document.referrer, window.location.origin);

const shareRoute = createRoute({
    beforeLoad: async ({ search }): Promise<void> => {
        const state = await getAuthState();

        if (state.signedIn) {
            return;
        }

        if (Object.keys(search).length) {
            savePendingShare({
                content: pickSharedContent(search),
                requiresConfirmation: requiresShareConfirmation(search)
            });
        }

        if (state.needsSetup) {
            redirect({
                throw: true,
                to: "/signup"
            });
        }

        redirect({
            search: {
                redirect: "/share"
            },
            throw: true,
            to: "/login"
        });
    },
    component: SharePage,
    getParentRoute: () => rootRoute,
    loader: ({ deps, location }): ShareRequest => {
        if (Object.keys(deps).length) {
            const internalShare = isInternalShare(location.state);

            return {
                requiresConfirmation: internalShare ? false : requiresShareConfirmation(deps),
                urls: extractSharedUrls(deps).map((url) => url.href)
            };
        }

        const pending = takePendingShare();

        return {
            requiresConfirmation: pending?.requiresConfirmation ?? false,
            urls: extractSharedUrls(pending?.content ?? {}).map((url) => url.href)
        };
    },
    loaderDeps: ({ search }) => search,
    path: "/share",
    validateSearch: shareSearch
});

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

const tagRoute = createRoute({
    beforeLoad: requireSignedIn,
    component: TagPage,
    getParentRoute: () => rootRoute,
    path: "/tags/$tag",
    validateSearch: parseListSearch
});

const loginRoute = createRoute({
    beforeLoad: requireGuest,
    component: LoginPage,
    getParentRoute: () => rootRoute,
    loader: getAuthState,
    path: "/login",
    validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
        const target = search["redirect"];

        return isLoginRedirect(target)
            ? {
                  redirect: target
              }
            : {};
    }
});

const signupRoute = createRoute({
    beforeLoad: requireSignupAvailable,
    component: SignupPage,
    getParentRoute: () => rootRoute,
    loader: getAuthState,
    path: "/signup"
});

const routeTree = rootRoute.addChildren([
    archiveRoute,
    homeRoute,
    loginRoute,
    readerRoute,
    settingsRoute,
    shareRoute,
    signupRoute,
    tagRoute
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
