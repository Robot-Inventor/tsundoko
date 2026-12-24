import { getShareVersion, isSharePath, pickSharedContent, savePendingShare } from "../lib/share";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { clearAuthState } from "../lib/client";
import { useCallback } from "react";

const useLoginRedirect = (): (() => void) => {
    const navigate = useNavigate();
    const { href, pathname, search } = useLocation();
    const version = isSharePath(pathname) ? getShareVersion() : null;

    return useCallback(() => {
        if (version) {
            const state = savePendingShare(pickSharedContent(search), version);
            if (!state) {
                return;
            }

            clearAuthState();
            void navigate({
                state,
                to: "/login"
            });

            return;
        }

        clearAuthState();
        void navigate({
            search: {
                redirect: href
            },
            to: "/login"
        });
    }, [href, navigate, search, version]);
};

export { useLoginRedirect };
