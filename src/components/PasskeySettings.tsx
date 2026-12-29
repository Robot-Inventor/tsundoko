import { type PasskeySummary, minimumPasskeysForDeletion } from "../lib/passkey";
import { type ReactNode, useState } from "react";
import { usePasskeyRegistration, usePasskeys } from "../hooks/usePasskeys";
import { Button } from "./ui/button";
import { DeletePasskeyDialog } from "./DeletePasskeyDialog";
import { PasskeyItem } from "./PasskeyItem";
import { ReauthenticateDialog } from "./ReauthenticateDialog";
import { SettingsListCard } from "./SettingsListCard";
import { useTranslation } from "react-i18next";

const PasskeySettings = ({ passkeyEditableUntil }: { passkeyEditableUntil: string }): ReactNode => {
    const { error, passkeys } = usePasskeys();
    const { addAllowed, addPasskey, handleError, isAdding } = usePasskeyRegistration(passkeyEditableUntil);

    const [reauthOpen, setReauthOpen] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<PasskeySummary | null>(null);
    const canDelete = Boolean(passkeys && passkeys.length >= minimumPasskeysForDeletion);
    const { t: translate } = useTranslation();

    return (
        <>
            <SettingsListCard
                emptyMessage={translate("passkey.empty")}
                error={error}
                itemKey={(passkey) => passkey.id}
                items={passkeys}
                renderItem={(passkey) => (
                    <PasskeyItem
                        canDelete={canDelete}
                        deleteAllowed={addAllowed}
                        onDelete={setDeleteTarget}
                        onReauthenticate={() => {
                            setReauthOpen(true);
                        }}
                        passkey={passkey}
                    />
                )}
            />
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
        </>
    );
};

export { PasskeySettings };
