import { type TokenAction, tokenActions, tokenPermissionLabelKeys } from "../lib/tokenPermissions";
import { Checkbox } from "./ui/checkbox";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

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

export { TokenPermissionFields };
