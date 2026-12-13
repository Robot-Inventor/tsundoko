import {
    type ShareRequest,
    type SharedContent,
    extractSharedUrls,
    isExternalReferrer,
    isInternalShare,
    pickSharedContent
} from "./lib/shareTarget";
import { clearPendingShare, getShareVersion, savePendingShare, takePendingShare } from "./lib/pendingShare";
import { createRoute, redirect } from "@tanstack/react-router";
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

const requiresShareConfirmation = (search: ShareSearch): boolean =>
    search.confirm === "1" || isExternalReferrer(document.referrer, window.location.origin);

const shareRoute = createRoute({
    beforeLoad: async ({ abortController, search }): Promise<void> => {
        const hasContent = Boolean(Object.keys(search).length);
        if (hasContent) {
            clearPendingShare();
        }

        const version = getShareVersion();
        const state = await getAuthState();

        if (state.signedIn) {
            return;
        }

        abortController.signal.throwIfAborted();
        const pending = savePendingShare(pickSharedContent(search), version);

        redirect({
            state: pending ?? {},
            throw: true,
            to: state.needsSetup ? "/signup" : "/login"
        });
    },
    component: SharePage,
    getParentRoute: () => appLayoutRoute,
    loader: ({ deps, location }): ShareRequest => {
        if (Object.keys(deps).length) {
            const internalShare = isInternalShare(location.state);

            return {
                requiresConfirmation: internalShare ? false : requiresShareConfirmation(deps),
                urls: extractSharedUrls(deps).map((url) => url.href)
            };
        }

        return (
            takePendingShare(location.state.pendingShareId) ?? {
                requiresConfirmation: false,
                urls: []
            }
        );
    },
    loaderDeps: ({ search }) => search,
    path: "/share",
    validateSearch: shareSearch
});

export { shareRoute, type ShareSearch };
