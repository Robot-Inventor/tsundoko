import { type Account, meClient } from "../lib/meClient";
import { authClient, clearAuthState } from "../lib/authClient";
import { createContext, useCallback, useContext } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "../lib/errorMessage";
import { longCacheTimeMs } from "../lib/queryClient";
import { notifyError } from "../lib/appToast";
import { queryKeys } from "../lib/queryKeys";
import { useRouter } from "@tanstack/react-router";

interface AccountContextValue {
    account: Account | null;
    // True when the last fetch failed, so the settings page can offer a retry instead of loading forever.
    failed: boolean;
    // Settings calls this after saving so the sidebar avatar and name change without a reload.
    refresh: () => void;
}

const AccountContext = createContext<AccountContextValue | null>(null);

// A failed request is an error state rather than a missing account, so callers can tell the two apart.
const loadAccount = async (): Promise<Account> => {
    const response = await meClient.api.me.$get();

    if (!response.ok) {
        throw new Error("Could not load the account.");
    }

    return response.json();
};

const useAccountState = (): AccountContextValue => {
    const queryClient = useQueryClient();
    const { data: account, isError } = useQuery({
        gcTime: longCacheTimeMs,
        queryFn: loadAccount,
        queryKey: queryKeys.account
    });

    // Settings saves through this so the sidebar picks up a new name or avatar without a reload.
    const refresh = useCallback((): void => {
        void queryClient.invalidateQueries({ queryKey: queryKeys.account });
    }, [queryClient]);

    return {
        account: account ?? null,
        failed: isError,
        refresh
    };
};

// Settings sends the user here when a sensitive change needs a sign-in newer than the editing window.
// Signing out first means the login page accepts the redirect instead of bouncing back to the app.
const useRelogin = (): (() => Promise<void>) => {
    const router = useRouter();

    return useCallback(async (): Promise<void> => {
        try {
            await authClient.signOut();
            clearAuthState();
            // Same reason as login: invalidating would rerun this page's guard and lose the redirect.
            await router.navigate({
                search: {
                    redirect: "/settings"
                },
                to: "/login"
            });
        } catch {
            notifyError(errorMessage("auth.reloginFailed"));
        }
    }, [router]);
};

const useAccountContext = (): AccountContextValue => {
    const value = useContext(AccountContext);

    if (!value) {
        throw new Error("AccountProvider is missing");
    }

    return value;
};

export { AccountContext, type AccountContextValue, useAccountContext, useAccountState, useRelogin };
