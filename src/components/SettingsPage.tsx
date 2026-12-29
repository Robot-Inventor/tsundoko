import { AccountSettings } from "./AccountSettings";
import { ApiTokenSettings } from "./ApiTokenSettings";
import { Button } from "./ui/button";
import { PasskeySettings } from "./PasskeySettings";
import { PreferencesSettings } from "./PreferencesSettings";
import type { ReactNode } from "react";
import { SessionSettings } from "./SessionSettings";
import { SettingsSection } from "./SettingsSection";
import { useAccountContext } from "../hooks/useAccount";
import { useTranslation } from "react-i18next";

const SettingsPage = (): ReactNode => {
    const { account, failed, refresh } = useAccountContext();
    const { t: translate } = useTranslation();

    return (
        <>
            <h1 className="mx-auto hidden max-w-2xl text-xl font-semibold md:block">{translate("page.settings")}</h1>
            <div className="mx-auto mt-4 max-w-2xl space-y-10">
                {failed && (
                    <div className="space-y-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
                        <p className="text-sm text-destructive" role="alert">
                            {translate("settings.loadFailed")}
                        </p>
                        <Button onClick={refresh} variant="outline">
                            {translate("common.retry")}
                        </Button>
                    </div>
                )}
                {!failed && account && (
                    <>
                        <SettingsSection title={translate("settings.accountTitle")}>
                            <AccountSettings account={account} />
                        </SettingsSection>
                        <SettingsSection title={translate("settings.preferencesTitle")}>
                            <PreferencesSettings />
                        </SettingsSection>
                        <SettingsSection
                            description={translate("passkey.description")}
                            title={translate("passkey.title")}
                        >
                            <PasskeySettings passkeyEditableUntil={account.passkeyEditableUntil} />
                        </SettingsSection>
                        <SettingsSection
                            description={translate("settings.sessionDescription")}
                            title={translate("settings.sessionTitle")}
                        >
                            <SessionSettings sessionRevocableUntil={account.sessionRevocableUntil} />
                        </SettingsSection>
                        <SettingsSection
                            description={translate("settings.tokenDescription")}
                            title={translate("settings.tokenTitle")}
                        >
                            <ApiTokenSettings account={account} />
                        </SettingsSection>
                    </>
                )}
                {!failed && !account && <p className="text-sm text-muted-foreground">{translate("common.loading")}</p>}
            </div>
        </>
    );
};

export { SettingsPage };
