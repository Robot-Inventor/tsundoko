import { type ReactNode, useState } from "react";
import { usePasskeyRegistration, usePasskeys } from "../hooks/usePasskeys";
import { Button } from "./ui/button";
import { FormError } from "./FormError";
import { PasskeyCard } from "./PasskeyCard";
import { ReauthenticateDialog } from "./ReauthenticateDialog";
import { minimumPasskeysForDeletion } from "../lib/passkey";
import { useAccountContext } from "../hooks/useAccount";
import { useTranslation } from "react-i18next";

const PasskeySettings = (): ReactNode => {
    const { account } = useAccountContext();
    const { error, passkeys } = usePasskeys();
    const { addAllowed, addPasskey, handleError, isAdding } = usePasskeyRegistration(
        account?.passkeyEditableUntil ?? ""
    );

    const [reauthOpen, setReauthOpen] = useState(false);
    const { t: translate } = useTranslation();

    return (
        <section className="space-y-4">
            <h2 className="text-lg font-semibold">{translate("passkey.title")}</h2>
            <FormError>{error}</FormError>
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
                            onReauthenticate={() => {
                                setReauthOpen(true);
                            }}
                            passkey={passkey}
                        />
                    </li>
                ))}
            </ul>
            <Button
                disabled={isAdding}
                onClick={() => {
                    if (addAllowed) {
                        void addPasskey();
                    } else {
                        setReauthOpen(true);
                    }
                }}
                variant="outline"
            >
                {translate("passkey.add")}
            </Button>
            <ReauthenticateDialog
                onCancel={() => {
                    setReauthOpen(false);
                }}
                open={reauthOpen}
            />
        </section>
    );
};

export { PasskeySettings };
