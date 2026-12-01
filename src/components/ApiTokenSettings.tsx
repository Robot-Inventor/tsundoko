// oxlint-disable import/max-dependencies -- Token settings combine API calls, dialogs, and locale-aware dates.
import { type ApiToken, type CreatedApiToken, listTokens } from "../lib/tokenClient";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { type ReactNode, useState } from "react";
import { notifyError, notifySuccess } from "../lib/appToast";
import { Button } from "./ui/button";
import { ConfirmDialog } from "./ConfirmDialog";
import { CreateTokenDialog } from "./CreateTokenDialog";
import { errorMessage } from "../lib/errorMessage";
import { formatDateTime } from "../lib/dateFormat";
import { queryKeys } from "../lib/queryKeys";
import { tokenPermissionLabelKeys } from "../lib/tokenPermissions";
import { useDeleteToken } from "../hooks/useTokenMutations";
import { useLocale } from "../hooks/useLocale";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

const CreatedTokenDialog = ({ onClose, token }: { onClose: () => void; token: CreatedApiToken | null }): ReactNode => {
    const { t: translate } = useTranslation();

    const copy = async (): Promise<void> => {
        if (!token) {
            return;
        }

        try {
            await navigator.clipboard.writeText(token.token);
            notifySuccess(translate("settings.tokenCopied"));
        } catch {
            notifyError(translate("settings.tokenCopyFailed"));
        }
    };

    return (
        <Dialog
            onOpenChange={(nextOpen) => {
                if (!nextOpen) {
                    onClose();
                }
            }}
            open={token !== null}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{translate("settings.tokenCreated")}</DialogTitle>
                    <DialogDescription>{translate("settings.tokenCreatedDescription")}</DialogDescription>
                </DialogHeader>
                <code className="rounded-lg bg-muted p-3 text-xs break-all">{token?.token}</code>
                <DialogFooter className="flex-row justify-end">
                    <Button onClick={onClose} variant="outline">
                        {translate("common.done")}
                    </Button>
                    <Button
                        onClick={() => {
                            void copy();
                        }}
                    >
                        {translate("settings.tokenCopy")}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

const TokenListItem = ({ onDelete, token }: { onDelete: (token: ApiToken) => void; token: ApiToken }): ReactNode => {
    const { locale } = useLocale();
    const { t: translate } = useTranslation();

    const format = (isoDate: string | null, fallback: string): string =>
        formatDateTime(locale, isoDate, translate(fallback));

    const description = [
        translate("settings.tokenCreatedAt", { date: format(token.createdAt, "common.unknownDate") }),
        token.expiresAt
            ? translate("settings.tokenExpiresAt", { date: format(token.expiresAt, "common.unknownDate") })
            : translate("settings.tokenNeverExpires"),
        translate("common.lastUsedAt", { date: format(token.lastRequest, "common.neverUsed") })
    ].join(" · ");

    const permissions = token.permissions.bookmarks
        .map((action) => translate(tokenPermissionLabelKeys[action]))
        .join(", ");

    return (
        <li className="flex flex-wrap items-start justify-between gap-2 py-3">
            <div className="space-y-1">
                <p className="font-medium">{token.name}</p>
                <p className="text-xs text-muted-foreground">
                    {token.start ?? ""}… · {permissions}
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

const ApiTokenSettings = (): ReactNode => {
    const { data: tokens, isError } = useQuery({
        queryFn: listTokens,
        queryKey: queryKeys.tokens
    });

    const [createOpen, setCreateOpen] = useState(false);
    const [created, setCreated] = useState<CreatedApiToken | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<ApiToken | null>(null);
    const removeToken = useDeleteToken();
    const { t: translate } = useTranslation();

    return (
        <section className="space-y-4">
            <div className="space-y-1">
                <h2 className="text-lg font-semibold">{translate("settings.tokenTitle")}</h2>
                <p className="text-sm text-muted-foreground">{translate("settings.tokenDescription")}</p>
            </div>
            {isError && (
                <p className="text-sm text-destructive" role="alert">
                    {errorMessage("token.loadFailed")}
                </p>
            )}
            {tokens && !tokens.length ? (
                <p className="text-sm text-muted-foreground">{translate("settings.tokenEmpty")}</p>
            ) : null}
            <ul className="divide-y">
                {tokens?.map((token) => (
                    <TokenListItem key={token.id} onDelete={setDeleteTarget} token={token} />
                ))}
            </ul>
            <Button
                onClick={() => {
                    setCreateOpen(true);
                }}
                variant="outline"
            >
                {translate("settings.tokenCreate")}
            </Button>
            <CreateTokenDialog
                onClose={() => {
                    setCreateOpen(false);
                }}
                onCreated={setCreated}
                open={createOpen}
            />
            <CreatedTokenDialog
                onClose={() => {
                    setCreated(null);
                }}
                token={created}
            />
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
        </section>
    );
};

export { ApiTokenSettings };
