import { type ReactNode, useState } from "react";
import { type SessionSummary, useRevokeSession } from "../hooks/useSessions";
import { errorMessage, formatDateTime } from "../lib/i18n";
import { notifyError, notifySuccess } from "../lib/client";
import { ConfirmDialog } from "./ConfirmDialog";
import { DestructiveButton } from "./DestructiveButton";
import { ListItemRow } from "./ListItemRow";
import { ReauthenticateDialog } from "./ReauthenticateDialog";
import { useLocale } from "../hooks/useLocale";
import { useTranslation } from "react-i18next";

const SessionItem = ({ revokeAllowed, session }: { revokeAllowed: boolean; session: SessionSummary }): ReactNode => {
    const [revoking, setRevoking] = useState(false);
    const [reauthOpen, setReauthOpen] = useState(false);
    const revokeSession = useRevokeSession();
    const { locale, timeZone } = useLocale();
    const { t: translate } = useTranslation();

    const unknownDate = translate("common.unknownDate");

    const signedInAt = translate("settings.sessionSignedInAt", {
        date: formatDateTime({ locale, timeZone }, session.createdAt, unknownDate)
    });

    const lastActive = translate("settings.sessionLastActive", {
        date: formatDateTime({ locale, timeZone }, session.updatedAt, unknownDate)
    });

    return (
        <>
            <ListItemRow
                action={
                    !session.current && (
                        <DestructiveButton
                            onClick={() => {
                                if (revokeAllowed) {
                                    setRevoking(true);
                                } else {
                                    setReauthOpen(true);
                                }
                            }}
                            size="sm"
                        >
                            {translate("settings.sessionRevoke")}
                        </DestructiveButton>
                    )
                }
            >
                <div className="flex items-center gap-2">
                    <p className="truncate font-medium">
                        {session.userAgent ?? translate("settings.sessionUnknownDevice")}
                    </p>
                    {session.current && (
                        <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs">
                            {translate("settings.sessionCurrent")}
                        </span>
                    )}
                </div>
                {session.ipAddress && (
                    <p className="text-xs text-muted-foreground">
                        {translate("settings.sessionIp", { ip: session.ipAddress })}
                    </p>
                )}
                <p className="whitespace-nowrap text-xs text-muted-foreground">{signedInAt}</p>
                <p className="whitespace-nowrap text-xs text-muted-foreground">{lastActive}</p>
            </ListItemRow>
            <ConfirmDialog
                busy={revokeSession.isPending}
                confirmLabel={translate("settings.sessionRevoke")}
                description={translate("settings.sessionRevokeDescription")}
                onCancel={() => {
                    setRevoking(false);
                }}
                onConfirm={() => {
                    void revokeSession
                        .mutateAsync(session.id)
                        .then(() => {
                            setRevoking(false);
                            notifySuccess(translate("settings.sessionRevoked"));
                        })
                        .catch(() => {
                            setRevoking(false);
                            notifyError(errorMessage("session.revokeFailed"));
                        });
                }}
                open={revoking}
                title={translate("settings.sessionRevokeTitle")}
                variant="destructive"
            />
            <ReauthenticateDialog
                onCancel={() => {
                    setReauthOpen(false);
                }}
                open={reauthOpen}
            />
        </>
    );
};

export { SessionItem };
