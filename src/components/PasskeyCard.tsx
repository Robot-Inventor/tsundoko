import type { PasskeyError, PasskeySummary } from "../lib/passkey";
import { type ReactNode, useState } from "react";
import { ConfirmDialog } from "./ConfirmDialog";
import { DestructiveButton } from "./DestructiveButton";
import { PasskeyInfo } from "./PasskeyInfo";
import { PasskeyRenameDialog } from "./PasskeyRenameDialog";
import { formatPasskeyName } from "../lib/i18n";
import { useDeletePasskey } from "../hooks/usePasskeys";
import { useLocale } from "../hooks/useLocale";
import { useTranslation } from "react-i18next";

interface PasskeyCardProps {
    canDelete: boolean;
    deleteAllowed: boolean;
    onError: (error: PasskeyError) => void;
    onReauthenticate: () => void;
    passkey: PasskeySummary;
}

const PasskeyCard = ({ canDelete, deleteAllowed, onError, onReauthenticate, passkey }: PasskeyCardProps): ReactNode => {
    const [renaming, setRenaming] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const deletePasskey = useDeletePasskey();
    const { locale } = useLocale();
    const { t: translate } = useTranslation();
    const name = formatPasskeyName(passkey.name, locale, translate("passkey.defaultName"));

    return (
        <div className="flex flex-wrap items-start justify-between gap-3 py-4">
            <PasskeyInfo
                name={name}
                onRename={() => {
                    setRenaming(true);
                }}
                passkey={passkey}
            />
            {canDelete && (
                <DestructiveButton
                    onClick={() => {
                        if (deleteAllowed) {
                            setDeleting(true);
                        } else {
                            onReauthenticate();
                        }
                    }}
                    size="sm"
                >
                    {translate("common.delete")}
                </DestructiveButton>
            )}
            <PasskeyRenameDialog
                onClose={() => {
                    setRenaming(false);
                }}
                open={renaming}
                passkeyId={passkey.id}
                passkeyName={passkey.name}
            />
            <ConfirmDialog
                busy={deletePasskey.isPending}
                confirmLabel={translate("common.delete")}
                description={translate("passkey.deleteDescription", { name })}
                onCancel={() => {
                    setDeleting(false);
                }}
                onConfirm={() => {
                    void deletePasskey.mutateAsync(passkey.id).then((result) => {
                        if (!result.ok) {
                            onError({ code: result.code, message: "" });
                        }

                        setDeleting(false);
                    });
                }}
                open={deleting}
                title={translate("passkey.deleteTitle")}
                variant="destructive"
            />
        </div>
    );
};

export { PasskeyCard };
