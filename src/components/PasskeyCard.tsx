import type { PasskeyError, PasskeySummary } from "../lib/passkey";
import { type ReactNode, useState } from "react";
import { Button } from "./ui/button";
import { ConfirmDialog } from "./ConfirmDialog";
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
    passkey: PasskeySummary;
}

const PasskeyCard = ({ canDelete, deleteAllowed, onError, passkey }: PasskeyCardProps): ReactNode => {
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
                <Button
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    disabled={!deleteAllowed}
                    onClick={() => {
                        setDeleting(true);
                    }}
                    size="sm"
                    variant="ghost"
                >
                    {translate("common.delete")}
                </Button>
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
