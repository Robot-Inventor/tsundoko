import { Button } from "./ui/button";
import { PasskeyCard } from "./PasskeyCard";
import type { ReactNode } from "react";
import { ReloginBanner } from "./ReloginBanner";
import { minimumPasskeysForDeletion } from "../lib/passkey";
import { useAccountContext } from "../hooks/useAccount";
import { usePasskeyRegistration } from "../hooks/usePasskeyRegistration";
import { usePasskeys } from "../hooks/usePasskeys";
import { useTranslation } from "react-i18next";

const PasskeySettings = (): ReactNode => {
    const { account } = useAccountContext();
    const { error, passkeys } = usePasskeys();
    const { addAllowed, addPasskey, handleError, isAdding } = usePasskeyRegistration(
        account?.passkeyEditableUntil ?? ""
    );

    const { t: translate } = useTranslation();

    return (
        <section className="space-y-4">
            <h2 className="text-lg font-semibold">{translate("passkey.title")}</h2>
            {account && !addAllowed ? (
                <ReloginBanner
                    actionLabel={translate("passkey.relogin")}
                    message={translate("passkey.reauthenticate")}
                />
            ) : null}
            {error ? (
                <p className="text-sm text-destructive" role="alert">
                    {error}
                </p>
            ) : null}
            {passkeys && !passkeys.length ? (
                <p className="text-sm text-muted-foreground">{translate("passkey.empty")}</p>
            ) : null}
            <ul className="divide-y">
                {passkeys?.map((passkey) => (
                    <li key={passkey.id}>
                        <PasskeyCard
                            canDelete={passkeys.length >= minimumPasskeysForDeletion}
                            deleteAllowed={addAllowed}
                            onError={handleError}
                            passkey={passkey}
                        />
                    </li>
                ))}
            </ul>
            <Button
                disabled={isAdding || !addAllowed}
                onClick={() => {
                    void addPasskey();
                }}
                variant="outline"
            >
                {translate("passkey.add")}
            </Button>
        </section>
    );
};

export { PasskeySettings };
