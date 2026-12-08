import { useAccountContext, useRelogin } from "../hooks/useAccount";
import { Button } from "./ui/button";
import { PasskeyCard } from "./PasskeyCard";
import type { ReactNode } from "react";
import { minimumPasskeysForDeletion } from "../lib/passkey";
import { usePasskeyRegistration } from "../hooks/usePasskeyRegistration";
import { usePasskeys } from "../hooks/usePasskeys";
import { useTranslation } from "react-i18next";

const PasskeySettings = (): ReactNode => {
    const { account } = useAccountContext();
    const { error, passkeys } = usePasskeys();
    const { addAllowed, addPasskey, handleError, isAdding } = usePasskeyRegistration(
        account?.passkeyEditableUntil ?? ""
    );

    const relogin = useRelogin();
    const { t: translate } = useTranslation();

    return (
        <section className="space-y-4">
            <h2 className="text-lg font-semibold">{translate("passkey.title")}</h2>
            {account && !addAllowed ? (
                <div
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/50 p-3"
                    role="status"
                >
                    <p className="text-sm">{translate("passkey.reauthenticate")}</p>
                    <Button
                        onClick={() => {
                            void relogin();
                        }}
                        size="sm"
                        variant="outline"
                    >
                        {translate("passkey.relogin")}
                    </Button>
                </div>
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
