import {
    type ShareRequest,
    type SharedContent,
    clearPendingShare,
    getShareVersion,
    pickSharedContent,
    resolveShareRequest,
    savePendingShare,
    takeTrustedShareLaunch
} from "../lib/share";
import { authStateQuery, sessionQuery } from "../lib/queries";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { SharePage } from "../components/SharePage";

interface ShareSearch extends SharedContent {
    confirm?: string;
    tags?: string | undefined;
}

interface ShareLoaderData extends ShareRequest {
    clientResolve: boolean;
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

const emptyShareRequest: ShareLoaderData = {
    clientResolve: true,
    requiresConfirmation: false,
    urls: []
};

const Route = createFileRoute("/_app/share")({
    beforeLoad: async ({ context, location, search }): Promise<void> => {
        const signedIn = await context.queryClient.query({ ...sessionQuery, staleTime: "static" });

        if (typeof window === "undefined") {
            if (signedIn) return;

            const state = await context.queryClient.query({ ...authStateQuery, staleTime: "static" });

            const destination = state.needsSetup ? "/signup" : "/signin";

            if (Object.keys(search).length) {
                redirect({
                    search: {
                        redirect: location.href
                    },
                    throw: true,
                    to: destination
                });
            }

            redirect({ throw: true, to: destination });
        }

        if (Object.keys(search).length) {
            clearPendingShare();
        }

        if (signedIn) {
            return;
        }

        const state = await context.queryClient.query({ ...authStateQuery, staleTime: "static" });
        const version = getShareVersion();

        takeTrustedShareLaunch();
        const pending = savePendingShare(pickSharedContent(search), version);

        redirect({
            state: pending ?? {},
            throw: true,
            to: state.needsSetup ? "/signup" : "/signin"
        });
    },
    component: SharePage,
    loader: ({ deps, location }): ShareLoaderData => {
        if (typeof window === "undefined") return emptyShareRequest;

        return {
            ...resolveShareRequest({ deps, state: location.state }),
            clientResolve: false
        };
    },
    loaderDeps: ({ search }) => search,
    validateSearch: shareSearch
});

export { type ShareLoaderData, type ShareSearch, Route };
