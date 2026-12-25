import { type ReactNode, useState } from "react";
import { type SessionSummary, useRevokeSession } from "../hooks/useSessions";
import { errorMessage, formatDateTime } from "../lib/i18n";
import { notifyError, notifySuccess } from "../lib/client";
import { Button } from "./ui/button";
import { ConfirmDialog } from "./ConfirmDialog";
import { useLocale } from "../hooks/useLocale";
import { useTranslation } from "react-i18next";

const SessionItem = ({ revokeAllowed, session }: { revokeAllowed: boolean; session: SessionSummary }): ReactNode => {
    const [revoking, setRevoking] = useState(false);
    const revokeSession = useRevokeSession();
    const { locale } = useLocale();
    const { t: translate } = useTranslation();

    const unknownDate = translate("common.unknownDate");

    const activity = [
        translate("settings.sessionSignedInAt", { date: formatDateTime(locale, session.createdAt, unknownDate) }),
        translate("settings.sessionLastActive", { date: formatDateTime(locale, session.updatedAt, unknownDate) })
    ].join(" · ");

    return (
        <li className="flex flex-wrap items-start justify-between gap-2 py-3">
            <div className="min-w-0 space-y-1">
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
                <p className="text-xs text-muted-foreground">{activity}</p>
            </div>
            {!session.current && (
                <Button
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    disabled={!revokeAllowed}
                    onClick={() => {
                        setRevoking(true);
                    }}
                    size="sm"
                    variant="ghost"
                >
                    {translate("settings.sessionRevoke")}
                </Button>
            )}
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
        </li>
    );
};

export { SessionItem };
