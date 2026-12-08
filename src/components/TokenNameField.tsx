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

export { TokenNameField };
