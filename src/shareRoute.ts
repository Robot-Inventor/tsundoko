import {
    type ShareRequest,
    type SharedContent,
    extractSharedUrls,
    isInternalShare,
    pickSharedContent,
    requiresShareConfirmation,
    takeTrustedShareLaunch
} from "./lib/shareTarget";
import { createRoute, redirect } from "@tanstack/react-router";
import { savePendingShare, takePendingShare } from "./lib/pendingShare";
import { SharePage } from "./components/SharePage";
import { appLayoutRoute } from "./layoutRoutes";
import { getAuthState } from "./lib/authClient";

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

const shareRoute = createRoute({
    beforeLoad: async ({ search }): Promise<void> => {
        const state = await getAuthState();

        if (state.signedIn) {
            return;
        }

        const trustedLaunch = takeTrustedShareLaunch();

        if (Object.keys(search).length) {
            savePendingShare({
                content: pickSharedContent(search),
                requiresConfirmation: requiresShareConfirmation(search, trustedLaunch)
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
    getParentRoute: () => appLayoutRoute,
    loader: ({ deps, location }): ShareRequest => {
        const trustedLaunch = takeTrustedShareLaunch();

        if (Object.keys(deps).length) {
            const internalShare = isInternalShare(location.state);

            return {
                requiresConfirmation: internalShare ? false : requiresShareConfirmation(deps, trustedLaunch),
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

export { shareRoute, type ShareSearch };
