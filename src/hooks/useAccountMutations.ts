import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AsyncMutation } from "../lib/mutationTypes";
import type { SortBy } from "../lib/bookmarkSort";
import { apiErrorMessage } from "../lib/errorMessage";
import { authClient } from "../lib/authClient";
import { authFetch } from "../lib/authFetch";
import { meClient } from "../lib/meClient";
import { queryKeys } from "../lib/queryKeys";

interface AccountPatch {
    locale?: "ja" | "en";
    readerMode?: boolean;
    sortByActive?: SortBy;
    sortByArchived?: SortBy;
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

            // A new sort order changes every cached list, not only the one on screen.
            if ("sortByActive" in json || "sortByArchived" in json) {
                void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkLists });
            }
        }
    });
};

const useUpdateAccountName = (): AsyncMutation<void, string> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (name: string) => {
            const result = await authClient.updateUser({ name });

            if (result.error) {
                throw new Error("Could not update the account name.");
            }
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: queryKeys.account });
        }
    });
};

const sendAvatar = async (request: RequestInit): Promise<void> => {
    const response = await authFetch("/api/me/avatar", request);

    if (!response.ok) {
        throw new Error(apiErrorMessage(await response.json().catch(() => null), "avatar.changeFailed"));
    }
};

const useUpdateAvatar = (): AsyncMutation<void, RequestInit> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: sendAvatar,
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: queryKeys.account });
        }
    });
};

export { usePatchAccount, useUpdateAccountName, useUpdateAvatar };
