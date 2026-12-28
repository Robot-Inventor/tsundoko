import type { PasskeyError, PasskeySummary } from "../lib/passkey";
import { ConfirmDialog } from "./ConfirmDialog";
import type { ReactNode } from "react";
import { formatPasskeyName } from "../lib/i18n";
import { useDeletePasskey } from "../hooks/usePasskeys";
import { useLocale } from "../hooks/useLocale";
import { useTranslation } from "react-i18next";

const DeletePasskeyDialog = ({
    onClose,
    onError,
    passkey
}: {
    onClose: () => void;
    onError: (error: PasskeyError) => void;
    passkey: PasskeySummary | null;
}): ReactNode => {
    const deletePasskey = useDeletePasskey();
    const { locale } = useLocale();
    const { t: translate } = useTranslation();
    const name = formatPasskeyName(passkey?.name ?? "", locale, translate("passkey.defaultName"));

    return (
        <ConfirmDialog
            busy={deletePasskey.isPending}
            confirmLabel={translate("common.delete")}
            description={translate("passkey.deleteDescription", { name })}
            onCancel={onClose}
            onConfirm={() => {
                if (!passkey) return;

                void deletePasskey.mutateAsync(passkey.id).then((result) => {
                    if (!result.ok) {
                        onError({ code: result.code, message: "" });
                    }

                    onClose();
                });
            }}
            open={passkey !== null}
            title={translate("passkey.deleteTitle")}
            variant="destructive"
        />
    );
};

export { DeletePasskeyDialog };
