import { notifyError, notifySuccess } from "../lib/appToast";
import type { ApiToken } from "../lib/tokenClient";
import { ConfirmDialog } from "./ConfirmDialog";
import type { ReactNode } from "react";
import { useDeleteToken } from "../hooks/useTokenMutations";
import { useTranslation } from "react-i18next";

const DeleteTokenDialog = ({
    deleteTarget,
    setDeleteTarget
}: {
    deleteTarget: ApiToken | null;
    setDeleteTarget: (target: ApiToken | null) => void;
}): ReactNode => {
    const removeToken = useDeleteToken();
    const { t: translate } = useTranslation();

    return (
        <ConfirmDialog
            busy={removeToken.isPending}
            confirmLabel={translate("settings.tokenDelete")}
            description={translate("settings.tokenDeleteDescription", { name: deleteTarget?.name ?? "" })}
            onCancel={() => {
                setDeleteTarget(null);
            }}
            onConfirm={() => {
                if (!deleteTarget) {
                    return;
                }

                void removeToken
                    .mutateAsync(deleteTarget.id)
                    .then(() => {
                        setDeleteTarget(null);
                        notifySuccess(translate("settings.tokenDeleted"));
                    })
                    .catch(() => {
                        notifyError(translate("errors.token.saveFailed"));
                    });
            }}
            open={deleteTarget !== null}
            title={translate("settings.tokenDeleteTitle")}
            variant="destructive"
        />
    );
};

export { DeleteTokenDialog };
