import { type ExpiryOption, defaultExpiry, maximumExpiryDays, minimumExpiryDays } from "./tokenExpiry";
import { type TokenAction, normalizeTokenPermissions } from "../lib/tokenPermissions";
import type { CreatedApiToken } from "../lib/tokenClient";
import { useCreateToken } from "../hooks/useTokenMutations";
import { useState } from "react";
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

interface CreateTokenDialogProps {
    onClose: () => void;
    onCreated: (token: CreatedApiToken) => void;
}

const useTokenCreation = ({ onClose, onCreated }: CreateTokenDialogProps): TokenCreationState => {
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
        } catch {
            setError(translate("errors.token.saveFailed"));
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

export { useTokenCreation };
