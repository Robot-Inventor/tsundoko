import * as client from "../lib/client";
import { type Account, meClient } from "../lib/tagClient";
import { type QueryKey, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiErrorMessage, errorMessage } from "../lib/i18n";
import { createContext, useCallback, useContext } from "react";
import { useRouter } from "@tanstack/react-router";

interface AccountContextValue {
    account: Account | null;
    failed: boolean;
    refresh: () => void;
}

const useInvalidatingMutation = <TData, TVariables>(
    queryKey: QueryKey,
    mutationFn: (variables: TVariables) => Promise<TData>
): client.AsyncMutation<TData, TVariables> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn,
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey });
        }
    });
};

type AccountPatch = Partial<
    Pick<Account, "locale" | "readerMode" | "sortByActive" | "sortByArchived" | "swipeActionLeft" | "swipeActionRight">
>;

const usePatchAccount = (): client.AsyncMutation<Response, AccountPatch> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (json: AccountPatch) => {
            const response = await meClient.api.me.$patch({ json });

            if (!response.ok) throw new Error("Could not update the account.");

            return response;
        },
        onSuccess: (_response, json) => {
            void queryClient.invalidateQueries({ queryKey: client.queryKeys.account });

            if ("sortByActive" in json || "sortByArchived" in json) {
                void queryClient.invalidateQueries({ queryKey: client.queryKeys.bookmarkLists });
            }
        }
    });
};

const useUpdateAccountName = (): client.AsyncMutation<void, string> =>
    useInvalidatingMutation(client.queryKeys.account, async (name: string) => {
        const result = await client.authClient.updateUser({ name });

        if (result.error) throw new Error("Could not update the account name.");
    });

const useUpdateAvatar = (): client.AsyncMutation<void, RequestInit> =>
    useInvalidatingMutation(client.queryKeys.account, async (request: RequestInit) => {
        const response = await client.authFetch("/api/me/avatar", request);

        if (!response.ok) {
            throw new Error(apiErrorMessage(await response.json().catch(() => null), "avatar.changeFailed"));
        }
    });

const AccountContext = createContext<AccountContextValue | null>(null);

const useAccountState = (): AccountContextValue => {
    const queryClient = useQueryClient();
    const { data: account, isError } = useQuery({
        gcTime: client.longCacheTimeMs,
        queryFn: async (): Promise<Account> => {
            const response = await meClient.api.me.$get();

            if (!response.ok) throw new Error("Could not load the account.");

            return response.json();
        },
        queryKey: client.queryKeys.account
    });

    const refresh = useCallback((): void => {
        void queryClient.invalidateQueries({ queryKey: client.queryKeys.account });
    }, [queryClient]);

    return {
        account: account ?? null,
        failed: isError,
        refresh
    };
};

const useSignInAgain = (): (() => Promise<void>) => {
    const router = useRouter();

    return useCallback(async (): Promise<void> => {
        try {
            await client.signOut();
            await router.navigate({
                search: {
                    redirect: "/settings"
                },
                to: "/signin"
            });
        } catch {
            client.notifyError(errorMessage("auth.signInAgainFailed"));
        }
    }, [router]);
};

const useAccountContext = (): AccountContextValue => {
    const value = useContext(AccountContext);

    if (!value) throw new Error("AccountContext is missing");

    return value;
};

export {
    type AccountContextValue,
    useInvalidatingMutation,
    usePatchAccount,
    useUpdateAccountName,
    useUpdateAvatar,
    AccountContext,
    useAccountState,
    useSignInAgain,
    useAccountContext
};
