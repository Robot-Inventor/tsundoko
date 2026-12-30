import { getShareVersion, isSharePath, pickSharedContent, savePendingShare } from "../lib/share";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";

const useSignInRedirect = (): (() => void) => {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { href, pathname, search } = useLocation();

    return useCallback(() => {
        if (isSharePath(pathname)) {
            const version = getShareVersion();
            const state = savePendingShare(pickSharedContent(search), version);
            if (!state) return;

            queryClient.clear();
            void navigate({ state, to: "/signin" });

            return;
        }

        queryClient.clear();
        void navigate({
            search: {
                redirect: href
            },
            to: "/signin"
        });
    }, [href, navigate, pathname, queryClient, search]);
};

export { useSignInRedirect };
