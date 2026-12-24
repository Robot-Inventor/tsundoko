import { type Account, meClient } from "../lib/tagClient";
import {
    type AsyncMutation,
    authClient,
    authFetch,
    longCacheTimeMs,
    notifyError,
    queryKeys,
    signOut
} from "../lib/client";
import { type QueryKey, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiErrorMessage, errorMessage } from "../lib/i18n";
import { createContext, useCallback, useContext } from "react";
import type { SortBy } from "../lib/bookmark";
import type { SwipeAction } from "../lib/swipeActions";
import { useRouter } from "@tanstack/react-router";

const useInvalidatingMutation = <TData, TVariables>(
    queryKey: QueryKey,
    mutationFn: (variables: TVariables) => Promise<TData>
): AsyncMutation<TData, TVariables> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn,
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey });
        }
    });
};

interface AccountPatch {
    locale?: "ja" | "en";
    readerMode?: boolean;
    sortByActive?: SortBy;
    sortByArchived?: SortBy;
    swipeActionLeft?: SwipeAction;
    swipeActionRight?: SwipeAction;
}

const usePatchAccount = (): AsyncMutation<Response, AccountPatch> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (json: AccountPatch) => {
            const response = await meClient.api.me.$patch({ json });

            if (!response.ok) {
                throw new Error("Could not update the account.");
            }

            return response;
        },
        onSuccess: (_response, json) => {
            void queryClient.invalidateQueries({ queryKey: queryKeys.account });

            if ("sortByActive" in json || "sortByArchived" in json) {
                void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkLists });
            }
        }
    });
};

const useUpdateAccountName = (): AsyncMutation<void, string> =>
    useInvalidatingMutation(queryKeys.account, async (name: string) => {
        const result = await authClient.updateUser({ name });

        if (result.error) {
            throw new Error("Could not update the account name.");
        }
    });

const sendAvatar = async (request: RequestInit): Promise<void> => {
    const response = await authFetch("/api/me/avatar", request);

    if (!response.ok) {
        throw new Error(apiErrorMessage(await response.json().catch(() => null), "avatar.changeFailed"));
    }
};

const useUpdateAvatar = (): AsyncMutation<void, RequestInit> => useInvalidatingMutation(queryKeys.account, sendAvatar);

interface AccountContextValue {
    account: Account | null;
    failed: boolean;
    refresh: () => void;
}

const AccountContext = createContext<AccountContextValue | null>(null);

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
            await signOut();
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
        throw new Error("AccountContext is missing");
    }

    return value;
};

export {
    AccountContext,
    type AccountContextValue,
    useAccountContext,
    useAccountState,
    useInvalidatingMutation,
    usePatchAccount,
    useRelogin,
    useUpdateAccountName,
    useUpdateAvatar
};
