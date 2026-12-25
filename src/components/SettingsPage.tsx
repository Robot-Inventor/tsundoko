import { AccountSettings } from "./AccountSettings";
import { ApiTokenSettings } from "./ApiTokenSettings";
import { Button } from "./ui/button";
import { FormError } from "./FormError";
import { PasskeySettings } from "./PasskeySettings";
import type { ReactNode } from "react";
import { SessionSettings } from "./SessionSettings";
import { useAccountContext } from "../hooks/useAccount";
import { useTranslation } from "react-i18next";

const SettingsPage = (): ReactNode => {
    const { account, failed, refresh } = useAccountContext();
    const { t: translate } = useTranslation();

    return (
        <>
            <h1 className="hidden text-xl font-semibold md:block">{translate("page.settings")}</h1>
            <div className="mt-4 max-w-2xl space-y-10">
                {failed && (
                    <div className="space-y-3">
                        <FormError>{translate("settings.loadFailed")}</FormError>
                        <Button onClick={refresh} variant="outline">
                            {translate("common.retry")}
                        </Button>
                    </div>
                )}
                {!failed && account && (
                    <>
                        <AccountSettings />
                        <PasskeySettings />
                        <SessionSettings />
                        <ApiTokenSettings />
                    </>
                )}
                {!failed && !account && <p className="text-muted-foreground">{translate("common.loading")}</p>}
            </div>
        </>
    );
};

export { SettingsPage };
