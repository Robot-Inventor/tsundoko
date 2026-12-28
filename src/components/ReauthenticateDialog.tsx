import { ConfirmDialog } from "./ConfirmDialog";
import type { ReactNode } from "react";
import { useSignInAgain } from "../hooks/useAccount";
import { useTranslation } from "react-i18next";

const ReauthenticateDialog = ({ onCancel, open }: { onCancel: () => void; open: boolean }): ReactNode => {
    const signInAgain = useSignInAgain();
    const { t: translate } = useTranslation();

    return (
        <ConfirmDialog
            busy={false}
            confirmLabel={translate("common.signInAgain")}
            description={translate("common.reauthenticateDescription")}
            onCancel={onCancel}
            onConfirm={() => {
                void signInAgain();
            }}
            open={open}
            title={translate("common.reauthenticateTitle")}
            variant="default"
        />
    );
};

export { ReauthenticateDialog };
