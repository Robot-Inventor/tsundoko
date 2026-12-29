import { notifyError, queryKeys } from "../lib/client";
import { useAccountContext, usePatchAccount } from "../hooks/useAccount";
import type { Account } from "../lib/tagClient";
import type { ReactNode } from "react";
import { Switch } from "./ui/switch";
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

        if (cannotChange) return;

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
        <div className="flex items-center justify-between gap-4 py-4">
            <div className="space-y-1">
                <label className="block cursor-pointer text-sm font-medium" htmlFor="reader-mode">
                    {translate("settings.readerModeLabel")}
                </label>
                <p className="text-sm text-muted-foreground" id="reader-mode-description">
                    {translate("settings.readerModeDescription")}
                </p>
            </div>
            <Switch
                aria-describedby="reader-mode-description"
                checked={checked}
                id="reader-mode"
                onCheckedChange={change}
            />
        </div>
    );
};

export { ReaderModeSettings };
