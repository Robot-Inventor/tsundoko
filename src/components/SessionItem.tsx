import { type ReactNode, useState } from "react";
import { type SessionSummary, useRevokeSession } from "../hooks/useSessions";
import { notifyError, notifySuccess } from "../lib/appToast";
import { Button } from "./ui/button";
import { ConfirmDialog } from "./ConfirmDialog";
import { errorMessage } from "../lib/errorMessage";
import { formatDateTime } from "../lib/dateFormat";
import { useLocale } from "../hooks/useLocale";
import { useTranslation } from "react-i18next";

interface SessionItemProps {
    revokeAllowed: boolean;
    session: SessionSummary;
}

const SessionItem = ({ revokeAllowed, session }: SessionItemProps): ReactNode => {
    const [revoking, setRevoking] = useState(false);
    const revokeSession = useRevokeSession();
    const { locale } = useLocale();
    const { t: translate } = useTranslation();

    const format = (isoDate: string, fallback: string): string => formatDateTime(locale, isoDate, translate(fallback));

    const activity = [
        translate("settings.sessionSignedInAt", { date: format(session.createdAt, "common.unknownDate") }),
        translate("settings.sessionLastActive", { date: format(session.updatedAt, "common.unknownDate") })
    ].join(" · ");

    const revoke = async (): Promise<void> => {
        try {
            await revokeSession.mutateAsync(session.id);
            setRevoking(false);
            notifySuccess(translate("settings.sessionRevoked"));
        } catch {
            setRevoking(false);
            notifyError(errorMessage("session.revokeFailed"));
        }
    };

    return (
        <li className="flex flex-wrap items-start justify-between gap-2 py-3">
            <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                    <p className="truncate font-medium">
                        {session.userAgent ?? translate("settings.sessionUnknownDevice")}
                    </p>
                    {session.current ? (
                        <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs">
                            {translate("settings.sessionCurrent")}
                        </span>
                    ) : null}
                </div>
                {session.ipAddress ? (
                    <p className="text-xs text-muted-foreground">
                        {translate("settings.sessionIp", { ip: session.ipAddress })}
                    </p>
                ) : null}
                <p className="text-xs text-muted-foreground">{activity}</p>
            </div>
            {session.current ? null : (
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
                    void revoke();
                }}
                open={revoking}
                title={translate("settings.sessionRevokeTitle")}
                variant="destructive"
            />
        </li>
    );
};

export { SessionItem };
