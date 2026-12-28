import { usePasskeyRegistration, usePasskeys } from "../hooks/usePasskeys";
import { Button } from "./ui/button";
import { FormError } from "./FormError";
import { PasskeyCard } from "./PasskeyCard";
import type { ReactNode } from "react";
import { SignInAgainBanner } from "./SignInAgainBanner";
import { minimumPasskeysForDeletion } from "../lib/passkey";
import { useAccountContext } from "../hooks/useAccount";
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
                <SignInAgainBanner
                    actionLabel={translate("passkey.signInAgain")}
                    message={translate("passkey.reauthenticate")}
                />
            ) : null}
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
