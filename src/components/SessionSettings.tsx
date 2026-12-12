import { type ReactNode, useState } from "react";
import { notifyError, notifySuccess } from "../lib/appToast";
import { useAccountContext, useRelogin } from "../hooks/useAccount";
import { useRevokeOtherSessions, useSessions } from "../hooks/useSessions";
import { Button } from "./ui/button";
import { ConfirmDialog } from "./ConfirmDialog";
import { SessionItem } from "./SessionItem";
import { errorMessage } from "../lib/errorMessage";
import { usePasskeyEditingAllowed } from "../hooks/usePasskeyEditing";
import { useTranslation } from "react-i18next";

const SessionSettings = (): ReactNode => {
    const { account } = useAccountContext();
    const { error, sessions } = useSessions();
    const revokeAllowed = usePasskeyEditingAllowed(account?.sessionRevocableUntil ?? "");
    const [othersOpen, setOthersOpen] = useState(false);
    const revokeOtherSessions = useRevokeOtherSessions();
    const relogin = useRelogin();
    const { t: translate } = useTranslation();

    const revokeOthers = async (): Promise<void> => {
        try {
            await revokeOtherSessions.mutateAsync();
            setOthersOpen(false);
            notifySuccess(translate("settings.sessionRevoked"));
        } catch {
            setOthersOpen(false);
            notifyError(errorMessage("session.revokeFailed"));
        }
    };

    return (
        <section className="space-y-4">
            <div className="space-y-1">
                <h2 className="text-lg font-semibold">{translate("settings.sessionTitle")}</h2>
                <p className="text-sm text-muted-foreground">{translate("settings.sessionDescription")}</p>
            </div>
            {account && !revokeAllowed ? (
                <div
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/50 p-3"
                    role="status"
                >
                    <p className="text-sm">{translate("settings.sessionReauthenticate")}</p>
                    <Button
                        onClick={() => {
                            void relogin();
                        }}
                        size="sm"
                        variant="outline"
                    >
                        {translate("settings.sessionRelogin")}
                    </Button>
                </div>
            ) : null}
            {error ? (
                <p className="text-sm text-destructive" role="alert">
                    {error}
                </p>
            ) : null}
            {sessions && !sessions.length ? (
                <p className="text-sm text-muted-foreground">{translate("settings.sessionEmpty")}</p>
            ) : null}
            <ul className="divide-y">
                {sessions?.map((session) => (
                    <SessionItem key={session.id} revokeAllowed={revokeAllowed} session={session} />
                ))}
            </ul>
            <Button
                disabled={!revokeAllowed}
                onClick={() => {
                    setOthersOpen(true);
                }}
                variant="outline"
            >
                {translate("settings.sessionRevokeOthers")}
            </Button>
            <ConfirmDialog
                busy={revokeOtherSessions.isPending}
                confirmLabel={translate("settings.sessionRevoke")}
                description={translate("settings.sessionRevokeOthersDescription")}
                onCancel={() => {
                    setOthersOpen(false);
                }}
                onConfirm={() => {
                    void revokeOthers();
                }}
                open={othersOpen}
                title={translate("settings.sessionRevokeOthersTitle")}
                variant="destructive"
            />
        </section>
    );
};

export { SessionSettings };
