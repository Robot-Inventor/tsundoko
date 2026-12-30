import { type ReactNode, useState } from "react";
import { formatDateTime, formatPasskeyName } from "../lib/i18n";
import { Button } from "./ui/button";
import { DestructiveButton } from "./DestructiveButton";
import { ListItemRow } from "./ListItemRow";
import { PasskeyRenameDialog } from "./PasskeyRenameDialog";
import type { PasskeySummary } from "../lib/passkey";
import { PencilIcon } from "lucide-react";
import { useLocale } from "../hooks/useLocale";
import { useTranslation } from "react-i18next";

interface PasskeyItemProps {
    canDelete: boolean;
    deleteAllowed: boolean;
    onDelete: (passkey: PasskeySummary) => void;
    onReauthenticate: () => void;
    passkey: PasskeySummary;
}

const PasskeyItem = ({
    canDelete,
    deleteAllowed,
    onDelete,
    onReauthenticate,
    passkey
}: PasskeyItemProps): ReactNode => {
    const [renaming, setRenaming] = useState(false);
    const { locale, timeZone } = useLocale();
    const { t: translate } = useTranslation();
    const name = formatPasskeyName(passkey.name, locale, translate("passkey.defaultName"));
    const unknownDate = translate("common.unknownDate");

    return (
        <>
            <ListItemRow
                action={
                    canDelete && (
                        <DestructiveButton
                            onClick={() => {
                                if (deleteAllowed) {
                                    onDelete(passkey);
                                } else {
                                    onReauthenticate();
                                }
                            }}
                            size="sm"
                        >
                            {translate("common.delete")}
                        </DestructiveButton>
                    )
                }
            >
                <div className="flex items-center gap-1">
                    <p className="truncate font-medium">{name}</p>
                    <Button
                        aria-label={translate("common.renamePasskeyLabel", { name })}
                        onClick={() => {
                            setRenaming(true);
                        }}
                        size="icon-sm"
                        variant="ghost"
                    >
                        <PencilIcon aria-hidden="true" />
                    </Button>
                </div>
                <p className="whitespace-nowrap text-xs text-muted-foreground">
                    {translate("common.createdAt", {
                        date: formatDateTime({ locale, timeZone }, passkey.createdAt, unknownDate)
                    })}
                </p>
                <p className="whitespace-nowrap text-xs text-muted-foreground">
                    {translate("common.lastUsedAt", {
                        date: formatDateTime({ locale, timeZone }, passkey.lastUsedAt, unknownDate)
                    })}
                </p>
            </ListItemRow>
            <PasskeyRenameDialog
                onClose={() => {
                    setRenaming(false);
                }}
                open={renaming}
                passkeyId={passkey.id}
                passkeyName={passkey.name}
            />
        </>
    );
};

export { PasskeyItem };
