import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { type ReactNode, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import {
    type TokenAction,
    normalizeTokenPermissions,
    tokenActions,
    tokenPermissionLabelKeys
} from "../lib/tokenPermissions";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import type { CreatedApiToken } from "../lib/tokenClient";
import { Input } from "./ui/Input";
import { useCreateToken } from "../hooks/useTokenMutations";
import { useTranslation } from "react-i18next";

const expiryOptions = ["1", "7", "30", "90", "custom", "never"] as const;
const minimumExpiryDays = 1;
const maximumExpiryDays = 365;
const defaultExpiry: ExpiryOption = "90";
const defaultCustomDays = "30";

type ExpiryOption = (typeof expiryOptions)[number];

const expiryDays = (option: ExpiryOption, customDays: string): number | null => {
    if (option === "never") {
        return null;
    }

    return Number(option === "custom" ? customDays : option);
};

interface CreateTokenDialogProps {
    onClose: () => void;
    onCreated: (token: CreatedApiToken) => void;
    open: boolean;
}

// oxlint-disable-next-line max-lines-per-function -- The dialog is one cohesive form.
const CreateTokenDialog = ({ onClose, onCreated, open }: CreateTokenDialogProps): ReactNode => {
    const [name, setName] = useState("");
    const [actions, setActions] = useState<TokenAction[]>(["read"]);
    const [expiry, setExpiry] = useState<ExpiryOption>(defaultExpiry);
    const [customDays, setCustomDays] = useState(defaultCustomDays);
    const [error, setError] = useState<string | null>(null);
    const createTokenMutation = useCreateToken();
    const { t: translate } = useTranslation();

    const days = expiryDays(expiry, customDays);
    const daysInvalid =
        days !== null && (!Number.isInteger(days) || days < minimumExpiryDays || days > maximumExpiryDays);

    const selected = new Set(actions);

    const expiryLabel = (option: ExpiryOption): string => {
        if (option === "custom") {
            return translate("settings.tokenExpiryCustom");
        }

        if (option === "never") {
            return translate("settings.tokenExpiryUnlimited");
        }

        return translate("settings.tokenExpiryDays", { count: Number(option) });
    };

    const expiryItems = expiryOptions.map((option) => ({ label: expiryLabel(option), value: option }));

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

    const close = (): void => {
        reset();
        onClose();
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
        } catch {
            setError(translate("errors.token.saveFailed"));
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
                    <div className="space-y-2">
                        <label className="block text-sm font-medium" htmlFor="token-name">
                            {translate("settings.tokenNameLabel")}
                        </label>
                        <Input
                            id="token-name"
                            maxLength={32}
                            onChange={(event) => {
                                setName(event.target.value);
                            }}
                            placeholder={translate("settings.tokenNamePlaceholder")}
                            required
                            value={name}
                        />
                    </div>
                    <fieldset className="space-y-2">
                        <legend className="text-sm font-medium">{translate("settings.tokenPermissionsLabel")}</legend>
                        {tokenActions.map((action) => {
                            const label = tokenPermissionLabelKeys[action];
                            const required = action === "read" && actions.some((item) => item !== "read");

                            return (
                                <label className="flex items-start gap-2 text-sm" key={action}>
                                    <Checkbox
                                        checked={required || selected.has(action)}
                                        disabled={required}
                                        onCheckedChange={(checked) => {
                                            toggleAction(action, checked);
                                        }}
                                    />
                                    <span>
                                        <span className="block">{translate(label)}</span>
                                        <span className="block text-muted-foreground">
                                            {translate(`${label}Description`)}
                                        </span>
                                    </span>
                                </label>
                            );
                        })}
                    </fieldset>
                    <div className="space-y-2">
                        <p className="text-sm font-medium">{translate("settings.tokenExpiryLabel")}</p>
                        <div className="flex flex-wrap items-center gap-2">
                            <Select
                                items={expiryItems}
                                onValueChange={(value) => {
                                    const option = expiryOptions.find((candidate) => candidate === value);

                                    if (option) {
                                        setExpiry(option);
                                    }
                                }}
                                value={expiry}
                            >
                                <SelectTrigger aria-label={translate("settings.tokenExpiryLabel")} className="w-40">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {expiryItems.map((option) => (
                                        <SelectItem key={option.value} value={option.value}>
                                            {option.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {expiry === "custom" ? (
                                <Input
                                    aria-label={translate("settings.tokenCustomDaysLabel")}
                                    className="w-24"
                                    max={maximumExpiryDays}
                                    min={minimumExpiryDays}
                                    onChange={(event) => {
                                        setCustomDays(event.target.value);
                                    }}
                                    type="number"
                                    value={customDays}
                                />
                            ) : null}
                        </div>
                    </div>
                    {error ? (
                        <p className="text-sm text-destructive" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <DialogFooter className="flex-row justify-end">
                        <Button onClick={close} type="button" variant="outline">
                            {translate("common.cancel")}
                        </Button>
                        <Button
                            disabled={createTokenMutation.isPending || name.trim() === "" || daysInvalid}
                            type="submit"
                        >
                            {translate("settings.tokenCreate")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};

export { CreateTokenDialog };
