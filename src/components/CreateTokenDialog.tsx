import { type CreatedApiToken, TokenRequestError } from "../lib/tagClient";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { type ExpiryOption, defaultExpiry, maximumExpiryDays, minimumExpiryDays } from "./tokenExpiry";
import { type ReactNode, useState } from "react";
import { type TokenAction, normalizeTokenPermissions } from "../lib/tokenPermissions";
import { TokenExpiryFields, TokenNameField, TokenPermissionFields } from "./TokenFields";
import { notifyError, notifySuccess } from "../lib/client";
import { Button } from "./ui/button";
import { useCreateToken } from "../hooks/useTokenMutations";
import { useTranslation } from "react-i18next";

interface CreateTokenDialogProps {
    onClose: () => void;
    onCreated: (token: CreatedApiToken) => void;
    open: boolean;
}

const CreateTokenDialog = ({ onClose, onCreated, open }: CreateTokenDialogProps): ReactNode => {
    const [name, setName] = useState("");
    const [actions, setActions] = useState<TokenAction[]>(["read"]);
    const [expiry, setExpiry] = useState<ExpiryOption>(defaultExpiry);
    const [customDays, setCustomDays] = useState("30");
    const [error, setError] = useState<string | null>(null);
    const createTokenMutation = useCreateToken();
    const { t: translate } = useTranslation();

    const days = expiry === "never" ? null : Number(expiry === "custom" ? customDays : expiry);
    const invalid = days !== null && (!Number.isInteger(days) || days < minimumExpiryDays || days > maximumExpiryDays);

    const close = (): void => {
        setName("");
        setActions(["read"]);
        setExpiry(defaultExpiry);
        setCustomDays("30");
        setError(null);
        onClose();
    };

    const submit = async (): Promise<void> => {
        if (!actions.length || invalid) {
            setError(translate(actions.length ? "settings.tokenInvalidDays" : "settings.tokenPermissionsRequired"));

            return;
        }

        setError(null);

        try {
            const permissions = normalizeTokenPermissions(actions);
            onCreated(await createTokenMutation.mutateAsync({ expiresInDays: days, name: name.trim(), permissions }));
            close();
        } catch (failure) {
            setError(
                failure instanceof TokenRequestError && failure.code === "token.reauthenticate"
                    ? translate("errors.token.reauthenticate")
                    : translate("errors.token.saveFailed")
            );
        }
    };

    return (
        <Dialog
            onOpenChange={(nextOpen) => {
                if (!nextOpen) {
                    close();
                }
            }}
            open={open}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{translate("settings.tokenCreate")}</DialogTitle>
                    <DialogDescription>{translate("settings.tokenDescription")}</DialogDescription>
                </DialogHeader>
                <form
                    className="space-y-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void submit();
                    }}
                >
                    <TokenNameField name={name} setName={setName} />
                    <TokenPermissionFields
                        actions={actions}
                        toggleAction={(action, checked) => {
                            setActions((previous) => {
                                const remaining = previous.filter((selected) => selected !== action);

                                return checked ? [...remaining, action] : remaining;
                            });
                        }}
                    />
                    <TokenExpiryFields
                        customDays={customDays}
                        expiry={expiry}
                        setCustomDays={setCustomDays}
                        setExpiry={setExpiry}
                    />
                    {error ? (
                        <p className="text-sm text-destructive" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <DialogFooter>
                        <Button onClick={close} type="button" variant="outline">
                            {translate("common.cancel")}
                        </Button>
                        <Button disabled={createTokenMutation.isPending || name.trim() === "" || invalid} type="submit">
                            {translate("settings.tokenCreate")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};

const CreatedTokenDialog = ({ onClose, token }: { onClose: () => void; token: CreatedApiToken | null }): ReactNode => {
    const { t: translate } = useTranslation();

    const copy = async (): Promise<void> => {
        if (!token) return;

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
                <DialogFooter>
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

export { CreateTokenDialog, CreatedTokenDialog };
