import { parseSearch, stringifySearch } from "./lib/search";
import {
    prepareReaderSurfaceCapture,
    rememberLeftLocation,
    revertReaderSurfaceCapture,
    shouldCapReaderPane,
    syncReaderScrolledMark
} from "./lib/readerGestures";
import { createQueryClient } from "./lib/queryClient";
import { createRouter } from "@tanstack/react-router";
import { getGlobalStartContext } from "@tanstack/react-start";
import { routeTree } from "./routeTree.gen";
import { setUnauthorizedHandler } from "./lib/apiFetch";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";

const isReaderPath = (pathname: string): boolean => pathname.startsWith("/reader/");

// oxlint-disable-next-line typescript/explicit-function-return-type -- Inferred from the generated route tree.
const getRouter = () => {
    const queryClient = createQueryClient();
    const nonce = getGlobalStartContext()?.nonce;
    const router = createRouter({
        context: {
            queryClient
        },
        defaultViewTransition: {
            types: (changeInfo) => {
                if (typeof document === "undefined") return false;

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

                if (!fromReader) return [];

                if (changeInfo.toLocation.state.readerDismiss) return ["reader-dismiss"];

                return prepareReaderSurfaceCapture() ? ["reader-close", "reader-close-scrolled"] : ["reader-close"];
            }
        },
        getScrollRestorationKey: (location) =>
            // oxlint-disable-next-line no-underscore-dangle -- Match TanStack Router's default history key.
            location.state.restoredListScrollKey ?? location.state.__TSR_key ?? location.href,
        parseSearch,
        routeTree,
        scrollRestoration: true,
        ...(nonce
            ? {
                  ssr: {
                      nonce
                  }
              }
            : {}),
        stringifySearch
    });

    setupRouterSsrQueryIntegration({
        queryClient,
        router
    });

    if (typeof window !== "undefined") {
        router.subscribe("onLoad", revertReaderSurfaceCapture);

        router.subscribe("onRendered", syncReaderScrolledMark);
        setUnauthorizedHandler(() => {
            queryClient.clear();
            void router.invalidate();
        });
    }

    return router;
};

declare module "@tanstack/react-router" {
    interface HistoryState {
        pendingShareId?: string | undefined;
        readerSourceScrollKey?: string | undefined;
        readerSourceGridOffset?: number | undefined;
        readerSourceScrollY?: number | undefined;
        readerDismiss?: boolean | undefined;
        restoredListScrollKey?: string | undefined;
        restoredListScrollY?: number | undefined;
    }

    interface Register {
        router: ReturnType<typeof getRouter>;
    }
}

export { getRouter };
