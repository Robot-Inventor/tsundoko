import { type ReactNode, useState } from "react";
import { notifyError, notifySuccess } from "../lib/client";
import { useFreshSignIn, useRevokeOtherSessions, useSessions } from "../hooks/useSessions";
import { ConfirmDialog } from "./ConfirmDialog";
import { DestructiveButton } from "./DestructiveButton";
import { ReauthenticateDialog } from "./ReauthenticateDialog";
import { SessionItem } from "./SessionItem";
import { SettingsListCard } from "./SettingsListCard";
import { useTranslation } from "react-i18next";

const SessionSettings = ({ sessionRevocableUntil }: { sessionRevocableUntil: string }): ReactNode => {
    const { error, sessions } = useSessions();
    const revokeAllowed = useFreshSignIn(sessionRevocableUntil);
    const [othersOpen, setOthersOpen] = useState(false);
    const [reauthOpen, setReauthOpen] = useState(false);
    const revokeOtherSessions = useRevokeOtherSessions();
    const { t: translate } = useTranslation();

    return (
        <>
            <SettingsListCard
                emptyMessage={translate("settings.sessionEmpty")}
                error={error}
                itemKey={(session) => session.id}
                items={sessions}
                renderItem={(session) => <SessionItem revokeAllowed={revokeAllowed} session={session} />}
            />
            <DestructiveButton
                onClick={() => {
                    if (revokeAllowed) {
                        setOthersOpen(true);
                    } else {
                        setReauthOpen(true);
                    }
                }}
            >
                {translate("settings.sessionRevokeOthers")}
            </DestructiveButton>
            <ReauthenticateDialog
                onCancel={() => {
                    setReauthOpen(false);
                }}
                open={reauthOpen}
            />
            <ConfirmDialog
                busy={revokeOtherSessions.isPending}
                confirmLabel={translate("settings.sessionRevoke")}
                description={translate("settings.sessionRevokeOthersDescription")}
                onCancel={() => {
                    setOthersOpen(false);
                }}
                onConfirm={() => {
                    void revokeOtherSessions
                        .mutateAsync()
                        .then(() => {
                            setOthersOpen(false);
                            notifySuccess(translate("settings.sessionRevoked"));
                        })
                        .catch(() => {
                            setOthersOpen(false);
                            notifyError(translate("errors.session.revokeFailed"));
                        });
                }}
                open={othersOpen}
                title={translate("settings.sessionRevokeOthersTitle")}
                variant="destructive"
            />
        </>
    );
};

export { SessionSettings };
