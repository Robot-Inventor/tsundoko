import { type PasskeySummary, minimumPasskeysForDeletion } from "../lib/passkey";
import { type ReactNode, useState } from "react";
import { usePasskeyRegistration, usePasskeys } from "../hooks/usePasskeys";
import { Button } from "./ui/button";
import { DeletePasskeyDialog } from "./DeletePasskeyDialog";
import { FormError } from "./FormError";
import { PasskeyItem } from "./PasskeyItem";
import { ReauthenticateDialog } from "./ReauthenticateDialog";
import { useAccountContext } from "../hooks/useAccount";
import { useTranslation } from "react-i18next";

const PasskeySettings = (): ReactNode => {
    const { account } = useAccountContext();
    const { error, passkeys } = usePasskeys();
    const { addAllowed, addPasskey, handleError, isAdding } = usePasskeyRegistration(
        account?.passkeyEditableUntil ?? ""
    );

    const [reauthOpen, setReauthOpen] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<PasskeySummary | null>(null);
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
                    <PasskeyItem
                        canDelete={passkeys.length >= minimumPasskeysForDeletion}
                        deleteAllowed={addAllowed}
                        key={passkey.id}
                        onDelete={setDeleteTarget}
                        onReauthenticate={() => {
                            setReauthOpen(true);
                        }}
                        passkey={passkey}
                    />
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
            <DeletePasskeyDialog
                onClose={() => {
                    setDeleteTarget(null);
                }}
                onError={handleError}
                passkey={deleteTarget}
            />
        </section>
    );
};

export { PasskeySettings };
