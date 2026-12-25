import { notifyError, notifySuccess } from "../lib/client";
import type { ApiToken } from "../lib/tagClient";
import { Button } from "./ui/button";
import { ConfirmDialog } from "./ConfirmDialog";
import type { ReactNode } from "react";
import { formatDateTime } from "../lib/i18n";
import { tokenPermissionLabelKeys } from "../lib/tokenPermissions";
import { useDeleteToken } from "../hooks/useTokenMutations";
import { useLocale } from "../hooks/useLocale";
import { useTranslation } from "react-i18next";

const TokenListItem = ({ onDelete, token }: { onDelete: (token: ApiToken) => void; token: ApiToken }): ReactNode => {
    const { locale } = useLocale();
    const { t: translate } = useTranslation();

    const unknownDate = translate("common.unknownDate");
    const neverUsed = translate("common.neverUsed");

    const description = [
        translate("settings.tokenCreatedAt", { date: formatDateTime(locale, token.createdAt, unknownDate) }),
        token.expiresAt
            ? translate("settings.tokenExpiresAt", { date: formatDateTime(locale, token.expiresAt, unknownDate) })
            : translate("settings.tokenNeverExpires"),
        translate("common.lastUsedAt", { date: formatDateTime(locale, token.lastRequest, neverUsed) })
    ].join(" ﾂｷ ");

    const permissions = token.permissions.bookmarks
        .map((action) => translate(tokenPermissionLabelKeys[action]))
        .join(", ");

    return (
        <li className="flex flex-wrap items-start justify-between gap-2 py-3">
            <div className="space-y-1">
                <p className="font-medium">{token.name}</p>
                <p className="text-xs text-muted-foreground">
                    {token.start ?? ""}窶ｦ ﾂｷ {permissions}
                </p>
                <p className="text-xs text-muted-foreground">{description}</p>
            </div>
            <Button
                onClick={() => {
                    onDelete(token);
                }}
                size="sm"
                variant="ghost"
            >
                {translate("settings.tokenDelete")}
            </Button>
        </li>
    );
};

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
                if (!deleteTarget) return;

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

export { DeleteTokenDialog, TokenListItem };
