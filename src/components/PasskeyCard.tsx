// oxlint-disable import/max-dependencies -- The card handles rename, deletion, and locale-aware labels.
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { type PasskeyError, type PasskeySummary, toPasskeyError } from "../lib/passkey";
import { type ReactNode, useState } from "react";
import { useDeletePasskey, useRenamePasskey } from "../hooks/usePasskeyMutations";
import { Button } from "./ui/button";
import { ConfirmDialog } from "./ConfirmDialog";
import { Input } from "./ui/Input";
import { PencilIcon } from "lucide-react";
import { authErrorMessage } from "../lib/errorMessage";
import { formatDateTime } from "../lib/dateFormat";
import { formatPasskeyName } from "../lib/localizedNames";
import { useLocale } from "../hooks/useLocale";
import { useTranslation } from "react-i18next";

interface PasskeyCardProps {
    canDelete: boolean;
    deleteAllowed: boolean;
    onError: (error: PasskeyError) => void;
    passkey: PasskeySummary;
}

// oxlint-disable-next-line max-lines-per-function -- Rename and delete share one card's state.
const PasskeyCard = ({ canDelete, deleteAllowed, onError, passkey }: PasskeyCardProps): ReactNode => {
    const [renaming, setRenaming] = useState(false);
    const [renameValue, setRenameValue] = useState(passkey.name);
    const [renameError, setRenameError] = useState<string | null>(null);
    const [deleting, setDeleting] = useState(false);
    const deletePasskey = useDeletePasskey();
    const renamePasskey = useRenamePasskey();
    const { locale } = useLocale();
    const { t: translate } = useTranslation();
    const name = formatPasskeyName(passkey.name, locale, translate("passkey.defaultName"));

    const openRename = (): void => {
        setRenameValue(passkey.name);
        setRenameError(null);
        setRenaming(true);
    };

    const saveName = async (): Promise<void> => {
        setRenameError(null);

        try {
            const result = await renamePasskey.mutateAsync({ id: passkey.id, name: renameValue.trim() });

            if (result.error) {
                setRenameError(authErrorMessage(toPasskeyError(result.error), "passkey.saveFailed"));
            } else {
                setRenaming(false);
            }
        } catch {
            setRenameError(translate("errors.passkey.saveFailed"));
        }
    };

    const removePasskey = async (): Promise<void> => {
        const result = await deletePasskey.mutateAsync(passkey.id);

        if (!result.ok) {
            onError({ code: result.code, message: "" });
        }

        setDeleting(false);
    };

    return (
        <div className="flex flex-wrap items-start justify-between gap-3 py-4">
            <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1">
                    <p className="truncate font-medium">{name}</p>
                    <Button
                        aria-label={translate("common.renamePasskeyLabel", { name })}
                        onClick={openRename}
                        size="icon-sm"
                        variant="ghost"
                    >
                        <PencilIcon aria-hidden="true" />
                    </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                    {translate("common.createdAt", {
                        date: formatDateTime(locale, passkey.createdAt, translate("common.unknownDate"))
                    })}
                </p>
                <p className="text-xs text-muted-foreground">
                    {translate("common.lastUsedAt", {
                        date: formatDateTime(locale, passkey.lastUsedAt, translate("common.unknownDate"))
                    })}
                </p>
            </div>
            {canDelete ? (
                <Button
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    disabled={!deleteAllowed}
                    onClick={() => {
                        setDeleting(true);
                    }}
                    size="sm"
                    variant="ghost"
                >
                    {translate("common.delete")}
                </Button>
            ) : null}
            <Dialog
                onOpenChange={(nextOpen) => {
                    if (!nextOpen) {
                        setRenaming(false);
                    }
                }}
                open={renaming}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{translate("passkey.renameTitle")}</DialogTitle>
                    </DialogHeader>
                    <form
                        className="space-y-4"
                        onSubmit={(event) => {
                            event.preventDefault();
                            void saveName();
                        }}
                    >
                        <Input
                            aria-label={translate("passkey.nameLabel")}
                            onChange={(event) => {
                                setRenameValue(event.target.value);
                            }}
                            required
                            value={renameValue}
                        />
                        {renameError ? (
                            <p className="text-sm text-destructive" role="alert">
                                {renameError}
                            </p>
                        ) : null}
                        <DialogFooter className="flex-row justify-end">
                            <Button
                                onClick={() => {
                                    setRenaming(false);
                                }}
                                type="button"
                                variant="outline"
                            >
                                {translate("common.cancel")}
                            </Button>
                            <Button disabled={renamePasskey.isPending || renameValue.trim() === ""} type="submit">
                                {translate("common.save")}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
            <ConfirmDialog
                busy={deletePasskey.isPending}
                confirmLabel={translate("common.delete")}
                description={translate("passkey.deleteDescription", { name })}
                onCancel={() => {
                    setDeleting(false);
                }}
                onConfirm={() => {
                    void removePasskey();
                }}
                open={deleting}
                title={translate("passkey.deleteTitle")}
                variant="destructive"
            />
        </div>
    );
};

export { PasskeyCard };
