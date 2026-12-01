import { useLocation, useNavigate } from "@tanstack/react-router";
import { clearAuthState } from "../lib/authClient";
import { useCallback } from "react";

const useLoginRedirect = (): (() => void) => {
    const navigate = useNavigate();
    const { href } = useLocation();

    return useCallback(() => {
        clearAuthState();
        void navigate({
            search: {
                redirect: href
            },
            to: "/login"
        });
    }, [href, navigate]);
};

export { useLoginRedirect };
