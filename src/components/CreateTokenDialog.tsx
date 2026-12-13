import { type CreatedApiToken, TokenRequestError } from "../lib/tokenClient";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { type ExpiryOption, defaultExpiry, maximumExpiryDays, minimumExpiryDays } from "./tokenExpiry";
import { type ReactNode, useState } from "react";
import { type TokenAction, normalizeTokenPermissions } from "../lib/tokenPermissions";
import { TokenExpiryFields, TokenNameField, TokenPermissionFields } from "./TokenFields";
import { notifyError, notifySuccess } from "../lib/appToast";
import { Button } from "./ui/button";
import { useCreateToken } from "../hooks/useTokenMutations";
import { useTranslation } from "react-i18next";

const defaultCustomDays = "30";

const expiryDays = (option: ExpiryOption, customDays: string): number | null => {
    if (option === "never") {
        return null;
    }

    return Number(option === "custom" ? customDays : option);
};

const invalidExpiryDays = (days: number | null): boolean =>
    days !== null && (!Number.isInteger(days) || days < minimumExpiryDays || days > maximumExpiryDays);

interface TokenCreationState {
    actions: TokenAction[];
    customDays: string;
    daysInvalid: boolean;
    error: string | null;
    expiry: ExpiryOption;
    name: string;
    reset: () => void;
    saving: boolean;
    setCustomDays: (value: string) => void;
    setExpiry: (value: ExpiryOption) => void;
    setName: (value: string) => void;
    submit: () => Promise<void>;
    toggleAction: (action: TokenAction, checked: boolean) => void;
}

const useTokenCreation = ({
    onClose,
    onCreated
}: Pick<CreateTokenDialogProps, "onClose" | "onCreated">): TokenCreationState => {
    const [name, setName] = useState("");
    const [actions, setActions] = useState<TokenAction[]>(["read"]);
    const [expiry, setExpiry] = useState<ExpiryOption>(defaultExpiry);
    const [customDays, setCustomDays] = useState(defaultCustomDays);
    const [error, setError] = useState<string | null>(null);
    const createTokenMutation = useCreateToken();
    const { t: translate } = useTranslation();

    const days = expiryDays(expiry, customDays);
    const daysInvalid = invalidExpiryDays(days);

    const toggleAction = (action: TokenAction, checked: boolean): void => {
        setActions((previous) => {
            const remaining = previous.filter((selectedAction) => selectedAction !== action);

            return checked ? [...remaining, action] : remaining;
        });
    };

    const reset = (): void => {
        setName("");
        setActions(["read"]);
        setExpiry(defaultExpiry);
        setCustomDays(defaultCustomDays);
        setError(null);
    };

    const submit = async (): Promise<void> => {
        if (!actions.length) {
            setError(translate("settings.tokenPermissionsRequired"));

            return;
        }

        if (daysInvalid) {
            setError(translate("settings.tokenInvalidDays"));

            return;
        }

        setError(null);

        try {
            const permissions = normalizeTokenPermissions(actions);
            onCreated(await createTokenMutation.mutateAsync({ expiresInDays: days, name: name.trim(), permissions }));
            onClose();
            reset();
        } catch (failure) {
            setError(
                failure instanceof TokenRequestError && failure.code === "token.reauthenticate"
                    ? translate("errors.token.reauthenticate")
                    : translate("errors.token.saveFailed")
            );
        }
    };

    return {
        actions,
        customDays,
        daysInvalid,
        error,
        expiry,
        name,
        reset,
        saving: createTokenMutation.isPending,
        setCustomDays,
        setExpiry,
        setName,
        submit,
        toggleAction
    };
};

interface CreateTokenDialogProps {
    onClose: () => void;
    onCreated: (token: CreatedApiToken) => void;
    open: boolean;
}

const CreateTokenDialog = ({ onClose, onCreated, open }: CreateTokenDialogProps): ReactNode => {
    const {
        actions,
        customDays,
        daysInvalid,
        error,
        expiry,
        name,
        reset,
        saving,
        setCustomDays,
        setExpiry,
        setName,
        submit,
        toggleAction
    } = useTokenCreation({ onClose, onCreated });

    const { t: translate } = useTranslation();

    const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>): void => {
        event.preventDefault();
        void submit();
    };

    return (
        <Dialog
            onOpenChange={(nextOpen) => {
                if (!nextOpen) {
                    reset();
                    onClose();
                }
            }}
            open={open}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{translate("settings.tokenCreate")}</DialogTitle>
                    <DialogDescription>{translate("settings.tokenDescription")}</DialogDescription>
                </DialogHeader>
                <form className="space-y-4" onSubmit={handleSubmit}>
                    <TokenNameField name={name} setName={setName} />
                    <TokenPermissionFields actions={actions} toggleAction={toggleAction} />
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
                        <Button
                            onClick={() => {
                                reset();
                                onClose();
                            }}
                            type="button"
                            variant="outline"
                        >
                            {translate("common.cancel")}
                        </Button>
                        <Button disabled={saving || name.trim() === "" || daysInvalid} type="submit">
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
