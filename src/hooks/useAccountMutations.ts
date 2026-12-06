import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AsyncMutation } from "../lib/mutationTypes";
import type { SortBy } from "../lib/bookmarkSort";
import type { SwipeAction } from "../lib/swipeActions";
import { apiErrorMessage } from "../lib/errorMessage";
import { authClient } from "../lib/authClient";
import { authFetch } from "../lib/authFetch";
import { meClient } from "../lib/meClient";
import { queryKeys } from "../lib/queryKeys";
import { useInvalidatingMutation } from "./useInvalidatingMutation";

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

export { usePatchAccount, useUpdateAccountName, useUpdateAvatar };
