import { errorMessage, isLocale } from "../lib/i18n";
import { OptionSelect } from "./OptionSelect";
import type { ReactNode } from "react";
import { notifyError } from "../lib/client";
import { useLocale } from "../hooks/useLocale";
import { usePatchAccount } from "../hooks/useAccount";
import { useTranslation } from "react-i18next";

const AccountLanguageSettings = (): ReactNode => {
    const { locale, setLocale } = useLocale();
    const patchAccount = usePatchAccount();
    const { t: translate } = useTranslation();

    return (
        <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-medium">{translate("settings.languageLabel")}</p>
            <OptionSelect
                ariaLabel={translate("settings.languageLabel")}
                className="w-full sm:w-40"
                items={
                    [
                        {
                            label: translate("settings.languageJa"),
                            value: "ja"
                        },
                        {
                            label: translate("settings.languageEn"),
                            value: "en"
                        }
                    ] as const
                }
                onValueChange={(next) => {
                    if (!isLocale(next)) return;

                    setLocale(next);
                    void patchAccount.mutateAsync({ locale: next }).catch(() => {
                        notifyError(errorMessage("auth.localeSaveFailed"));
                    });
                }}
                value={locale}
            />
        </div>
    );
};

export { AccountLanguageSettings };
