import { type ExpiryOption, expiryOptions, maximumExpiryDays, minimumExpiryDays } from "./tokenExpiry";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Input } from "./ui/Input";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

interface TokenExpiryFieldsProps {
    customDays: string;
    expiry: ExpiryOption;
    setCustomDays: (value: string) => void;
    setExpiry: (value: ExpiryOption) => void;
}

const TokenExpiryFields = ({ customDays, expiry, setCustomDays, setExpiry }: TokenExpiryFieldsProps): ReactNode => {
    const { t: translate } = useTranslation();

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

export { TokenExpiryFields };
