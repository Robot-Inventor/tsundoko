import { type ExpiryOption, expiryOptions, maximumExpiryDays, minimumExpiryDays } from "./tokenExpiry";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { type TokenAction, tokenActions, tokenPermissionLabelKeys } from "../lib/tokenPermissions";
import { Checkbox } from "./ui/checkbox";
import { Input } from "./ui/Input";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

const TokenNameField = ({ name, setName }: { name: string; setName: (value: string) => void }): ReactNode => {
    const { t: translate } = useTranslation();

    return (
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
    );
};

interface TokenPermissionFieldsProps {
    actions: TokenAction[];
    toggleAction: (action: TokenAction, checked: boolean) => void;
}

const TokenPermissionFields = ({ actions, toggleAction }: TokenPermissionFieldsProps): ReactNode => {
    const { t: translate } = useTranslation();
    const selected = new Set(actions);

    return (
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
                            <span className="block text-muted-foreground">{translate(`${label}Description`)}</span>
                        </span>
                    </label>
                );
            })}
        </fieldset>
    );
};

interface TokenExpiryFieldsProps {
    customDays: string;
    expiry: ExpiryOption;
    setCustomDays: (value: string) => void;
    setExpiry: (value: ExpiryOption) => void;
}

const TokenExpiryFields = ({ customDays, expiry, setCustomDays, setExpiry }: TokenExpiryFieldsProps): ReactNode => {
    const { t: translate } = useTranslation();

    const expiryLabel = (option: ExpiryOption): string => {
        if (option === "custom") return translate("settings.tokenExpiryCustom");

        if (option === "never") return translate("settings.tokenExpiryUnlimited");

        return translate("settings.tokenExpiryDays", { count: Number(option) });
    };

    const expiryItems = expiryOptions.map((option) => ({ label: expiryLabel(option), value: option }));

    return (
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
    );
};

export { TokenExpiryFields, TokenNameField, TokenPermissionFields };
