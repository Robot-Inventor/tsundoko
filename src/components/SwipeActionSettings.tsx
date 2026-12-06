// oxlint-disable import/max-dependencies -- Swipe action settings cover both sides' selects with optimistic saves.
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { defaultSwipeActions, parseSwipeAction } from "../lib/swipeActions";
import type { Account } from "../lib/meClient";
import type { ReactNode } from "react";
import { errorMessage } from "../lib/errorMessage";
import { notifyError } from "../lib/appToast";
import { queryKeys } from "../lib/queryKeys";
import { useAccountContext } from "../hooks/useAccount";
import { usePatchAccount } from "../hooks/useAccountMutations";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

type SwipeActionField = "swipeActionLeft" | "swipeActionRight";

const SwipeActionSettings = (): ReactNode => {
    const { account } = useAccountContext();
    const queryClient = useQueryClient();
    const patchAccount = usePatchAccount();
    const { t: translate } = useTranslation();

    const change = (field: SwipeActionField, value: string | null): void => {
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

    const options = [
        {
            label: translate("bookmark.actionArchive"),
            value: "archive"
        },
        {
            label: translate("bookmark.actionDelete"),
            value: "delete"
        },
        {
            label: translate("bookmark.actionEdit"),
            value: "edit"
        }
    ] as const;

    const selects = [
        {
            field: "swipeActionLeft",
            label: translate("settings.swipeActionLeft"),
            value: account?.swipeActionLeft ?? defaultSwipeActions.left
        },
        {
            field: "swipeActionRight",
            label: translate("settings.swipeActionRight"),
            value: account?.swipeActionRight ?? defaultSwipeActions.right
        }
    ] as const;

    return (
        <div className="space-y-2">
            <p className="text-sm font-medium">{translate("settings.swipeActionLabel")}</p>
            <div className="flex gap-2">
                {selects.map((select) => (
                    <div className="space-y-1" key={select.field}>
                        <p className="text-xs text-muted-foreground">{select.label}</p>
                        <Select
                            items={options}
                            onValueChange={(value) => {
                                change(select.field, value);
                            }}
                            value={select.value}
                        >
                            <SelectTrigger aria-label={select.label} className="w-36">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {options.map((option) => (
                                    <SelectItem key={option.value} value={option.value}>
                                        {option.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                ))}
            </div>
        </div>
    );
};

export { SwipeActionSettings };
