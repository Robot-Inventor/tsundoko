import { notifyError, queryKeys } from "../lib/client";
import { useAccountContext, usePatchAccount } from "../hooks/useAccount";
import type { Account } from "../lib/tagClient";
import { Checkbox } from "./ui/checkbox";
import type { ReactNode } from "react";
import { errorMessage } from "../lib/i18n";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

const ReaderModeSettings = (): ReactNode => {
    const { account } = useAccountContext();
    const queryClient = useQueryClient();
    const patchAccount = usePatchAccount();
    const { t: translate } = useTranslation();
    const checked = account?.readerMode ?? false;

    const change = (next: boolean): void => {
        const cannotChange = !account || next === checked || patchAccount.isPending;

        if (cannotChange) {
            return;
        }

        const previous = queryClient.getQueryData<Account>(queryKeys.account);

        queryClient.setQueryData<Account>(queryKeys.account, (current) =>
            current
                ? {
                      ...current,
                      readerMode: next
                  }
                : current
        );

        void patchAccount.mutateAsync({ readerMode: next }).catch(() => {
            queryClient.setQueryData(queryKeys.account, previous);
            notifyError(errorMessage("auth.readerModeSaveFailed"));
        });
    };

    return (
        <label className="flex cursor-pointer items-start gap-2 text-sm">
            <Checkbox checked={checked} onCheckedChange={change} />
            <span>
                <span className="block font-medium">{translate("settings.readerModeLabel")}</span>
                <span className="block text-muted-foreground">{translate("settings.readerModeDescription")}</span>
            </span>
        </label>
    );
};

export { ReaderModeSettings };
