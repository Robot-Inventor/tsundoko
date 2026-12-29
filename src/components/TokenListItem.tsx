import type { ApiToken } from "../lib/tagClient";
import { DestructiveButton } from "./DestructiveButton";
import { ListItemRow } from "./ListItemRow";
import type { ReactNode } from "react";
import { formatDateTime } from "../lib/i18n";
import { tokenPermissionLabelKeys } from "../lib/tokenPermissions";
import { useLocale } from "../hooks/useLocale";
import { useTranslation } from "react-i18next";

const TokenListItem = ({ onDelete, token }: { onDelete: (token: ApiToken) => void; token: ApiToken }): ReactNode => {
    const { locale } = useLocale();
    const { t: translate } = useTranslation();

    const unknownDate = translate("common.unknownDate");
    const neverUsed = translate("common.neverUsed");

    const createdAt = translate("common.createdAt", {
        date: formatDateTime(locale, token.createdAt, unknownDate)
    });

    const expiresAt = token.expiresAt
        ? translate("settings.tokenExpiresAt", { date: formatDateTime(locale, token.expiresAt, unknownDate) })
        : translate("settings.tokenNeverExpires");

    const lastUsedAt = translate("common.lastUsedAt", {
        date: formatDateTime(locale, token.lastRequest, neverUsed)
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
            <p className="font-medium">{token.name}</p>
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
