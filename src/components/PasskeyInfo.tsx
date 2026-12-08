import { Button } from "./ui/button";
import type { PasskeySummary } from "../lib/passkey";
import { PencilIcon } from "lucide-react";
import type { ReactNode } from "react";
import { formatDateTime } from "../lib/dateFormat";
import { useLocale } from "../hooks/useLocale";
import { useTranslation } from "react-i18next";

interface PasskeyInfoProps {
    name: string;
    onRename: () => void;
    passkey: PasskeySummary;
}

const PasskeyInfo = ({ name, onRename, passkey }: PasskeyInfoProps): ReactNode => {
    const { locale } = useLocale();
    const { t: translate } = useTranslation();

    return (
        <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1">
                <p className="truncate font-medium">{name}</p>
                <Button
                    aria-label={translate("common.renamePasskeyLabel", { name })}
                    onClick={onRename}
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
    );
};

export { PasskeyInfo };
