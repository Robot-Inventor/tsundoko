import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import type { ReactNode } from "react";
import { errorMessage } from "../lib/errorMessage";
import { isLocale } from "../lib/locale";
import { notifyError } from "../lib/appToast";
import { useLocale } from "../hooks/useLocale";
import { usePatchAccount } from "../hooks/useAccountMutations";
import { useTranslation } from "react-i18next";

const AccountLanguageSettings = (): ReactNode => {
    const { locale, setLocale } = useLocale();
    const patchAccount = usePatchAccount();
    const { t: translate } = useTranslation();

    const changeLocale = (next: string | null): void => {
        if (!isLocale(next)) {
            return;
        }

        setLocale(next);
        void patchAccount.mutateAsync({ locale: next }).catch(() => {
            notifyError(errorMessage("auth.localeSaveFailed"));
        });
    };

    const languages = [
        {
            label: translate("settings.languageJa"),
            value: "ja"
        },
        {
            label: translate("settings.languageEn"),
            value: "en"
        }
    ] as const;

    return (
        <div className="space-y-2">
            <p className="text-sm font-medium">{translate("settings.languageLabel")}</p>
            <Select items={languages} onValueChange={changeLocale} value={locale}>
                <SelectTrigger aria-label={translate("settings.languageLabel")} className="w-40">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    {languages.map((language) => (
                        <SelectItem key={language.value} value={language.value}>
                            {language.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
};

export { AccountLanguageSettings };
