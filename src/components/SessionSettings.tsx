import { type ReactNode, useState } from "react";
import { notifyError, notifySuccess } from "../lib/client";
import { useFreshSignIn, useRevokeOtherSessions, useSessions } from "../hooks/useSessions";
import { ConfirmDialog } from "./ConfirmDialog";
import { DestructiveButton } from "./DestructiveButton";
import { ReauthenticateDialog } from "./ReauthenticateDialog";
import { SessionItem } from "./SessionItem";
import { useAccountContext } from "../hooks/useAccount";
import { useTranslation } from "react-i18next";

const SessionSettings = (): ReactNode => {
    const { account } = useAccountContext();
    const { error, sessions } = useSessions();
    const revokeAllowed = useFreshSignIn(account?.sessionRevocableUntil ?? "");
    const [othersOpen, setOthersOpen] = useState(false);
    const [reauthOpen, setReauthOpen] = useState(false);
    const revokeOtherSessions = useRevokeOtherSessions();
    const { t: translate } = useTranslation();

    return (
        <section className="space-y-4">
            <div className="space-y-1">
                <h2 className="text-lg font-semibold">{translate("settings.sessionTitle")}</h2>
                <p className="text-sm text-muted-foreground">{translate("settings.sessionDescription")}</p>
            </div>
            {error && (
                <p className="text-sm text-destructive" role="alert">
                    {error}
                </p>
            )}
            {sessions && !sessions.length && (
                <p className="text-sm text-muted-foreground">{translate("settings.sessionEmpty")}</p>
            )}
            <ul className="divide-y">
                {sessions?.map((session) => (
                    <SessionItem key={session.id} revokeAllowed={revokeAllowed} session={session} />
                ))}
            </ul>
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
        </section>
    );
};

export { SessionSettings };
