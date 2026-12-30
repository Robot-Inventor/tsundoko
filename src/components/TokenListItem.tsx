import type { ApiToken } from "../lib/tagClient";
import { Button } from "./ui/button";
import { DestructiveButton } from "./DestructiveButton";
import { ListItemRow } from "./ListItemRow";
import { PencilIcon } from "lucide-react";
import type { ReactNode } from "react";
import { formatDateTime } from "../lib/i18n";
import { tokenPermissionLabelKeys } from "../lib/tokenPermissions";
import { useLocale } from "../hooks/useLocale";
import { useTranslation } from "react-i18next";

interface TokenListItemProps {
    editAllowed: boolean;
    onDelete: (token: ApiToken) => void;
    onEdit: (token: ApiToken) => void;
    onReauthenticate: () => void;
    token: ApiToken;
}

const TokenListItem = ({ editAllowed, onDelete, onEdit, onReauthenticate, token }: TokenListItemProps): ReactNode => {
    const { locale, timeZone } = useLocale();
    const { t: translate } = useTranslation();

    const unknownDate = translate("common.unknownDate");
    const neverUsed = translate("common.neverUsed");

    const createdAt = translate("common.createdAt", {
        date: formatDateTime({ locale, timeZone }, token.createdAt, unknownDate)
    });

    const expiresAt = token.expiresAt
        ? translate("settings.tokenExpiresAt", {
              date: formatDateTime({ locale, timeZone }, token.expiresAt, unknownDate)
          })
        : translate("settings.tokenNeverExpires");

    const lastUsedAt = translate("common.lastUsedAt", {
        date: formatDateTime({ locale, timeZone }, token.lastRequest, neverUsed)
    });

    const permissions = token.permissions.bookmarks
        .map((action) => translate(tokenPermissionLabelKeys[action]))
        .join(", ");

    return (
        <ListItemRow
            action={
                <DestructiveButton
                    onClick={() => {
                        onDelete(token);
                    }}
                    size="sm"
                >
                    {translate("settings.tokenDelete")}
                </DestructiveButton>
            }
        >
            <div className="flex items-center gap-1">
                <p className="truncate font-medium">{token.name}</p>
                <Button
                    aria-label={translate("common.editTokenLabel", { name: token.name ?? "" })}
                    onClick={() => {
                        if (editAllowed) {
                            onEdit(token);
                        } else {
                            onReauthenticate();
                        }
                    }}
                    size="icon-sm"
                    variant="ghost"
                >
                    <PencilIcon aria-hidden="true" />
                </Button>
            </div>
            <p className="text-xs text-muted-foreground">
                {token.start ?? ""}… · {permissions}
            </p>
            <p className="whitespace-nowrap text-xs text-muted-foreground">{createdAt}</p>
            <p className="whitespace-nowrap text-xs text-muted-foreground">{expiresAt}</p>
            <p className="whitespace-nowrap text-xs text-muted-foreground">{lastUsedAt}</p>
        </ListItemRow>
    );
};

export { TokenListItem };
