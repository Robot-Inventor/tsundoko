import { AccountAvatarForm } from "./AccountAvatarForm";
import { AccountLanguageSettings } from "./AccountLanguageSettings";
import { AccountNameForm } from "./AccountNameForm";
import type { ReactNode } from "react";
import { ReaderModeSettings } from "./ReaderModeSettings";
import { SwipeActionSettings } from "./SwipeActionSettings";
import { useAccountContext } from "../hooks/useAccount";
import { useTranslation } from "react-i18next";

const AccountSettings = (): ReactNode => {
    const { account } = useAccountContext();
    const { t: translate } = useTranslation();

    if (!account) {
        return (
            <section className="space-y-4">
                <h2 className="text-lg font-semibold">{translate("settings.accountTitle")}</h2>
                <p className="text-muted-foreground">{translate("common.loading")}</p>
            </section>
        );
    }

    return (
        <section className="space-y-4">
            <h2 className="text-lg font-semibold">{translate("settings.accountTitle")}</h2>
            <AccountAvatarForm account={account} />
            <AccountNameForm account={account} />
            <AccountLanguageSettings />
            <ReaderModeSettings />
            <SwipeActionSettings />
        </section>
    );
};

export { AccountSettings };
