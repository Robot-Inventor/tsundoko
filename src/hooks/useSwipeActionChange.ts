import type { Account } from "../lib/meClient";
import { errorMessage } from "../lib/errorMessage";
import { notifyError } from "../lib/appToast";
import { parseSwipeAction } from "../lib/swipeActions";
import { queryKeys } from "../lib/queryKeys";
import { usePatchAccount } from "./useAccountMutations";
import { useQueryClient } from "@tanstack/react-query";

type SwipeActionField = "swipeActionLeft" | "swipeActionRight";

const useSwipeActionChange = (account: Account | null): ((field: SwipeActionField, value: string | null) => void) => {
    const queryClient = useQueryClient();
    const patchAccount = usePatchAccount();

    return (field, value): void => {
        if (!account || patchAccount.isPending) {
            return;
        }

        const previous = queryClient.getQueryData<Account>(queryKeys.account);
        const next = parseSwipeAction(value, account[field]);

        if (next === account[field]) {
            return;
        }

        queryClient.setQueryData<Account>(queryKeys.account, (current) =>
            current
                ? {
                      ...current,
                      [field]: next
                  }
                : current
        );

        void patchAccount.mutateAsync({ [field]: next }).catch(() => {
            queryClient.setQueryData(queryKeys.account, previous);
            notifyError(errorMessage("auth.swipeActionSaveFailed"));
        });
    };
};

export { type SwipeActionField, useSwipeActionChange };
