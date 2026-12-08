import type { ApiToken } from "../lib/tokenClient";
import { Button } from "./ui/button";
import type { ReactNode } from "react";
import { formatDateTime } from "../lib/dateFormat";
import { tokenPermissionLabelKeys } from "../lib/tokenPermissions";
import { useLocale } from "../hooks/useLocale";
import { useTranslation } from "react-i18next";

const TokenListItem = ({ onDelete, token }: { onDelete: (token: ApiToken) => void; token: ApiToken }): ReactNode => {
    const { locale } = useLocale();
    const { t: translate } = useTranslation();

    const format = (isoDate: string | null, fallback: string): string =>
        formatDateTime(locale, isoDate, translate(fallback));

    const description = [
        translate("settings.tokenCreatedAt", { date: format(token.createdAt, "common.unknownDate") }),
        token.expiresAt
            ? translate("settings.tokenExpiresAt", { date: format(token.expiresAt, "common.unknownDate") })
            : translate("settings.tokenNeverExpires"),
        translate("common.lastUsedAt", { date: format(token.lastRequest, "common.neverUsed") })
    ].join(" · ");

    const permissions = token.permissions.bookmarks
        .map((action) => translate(tokenPermissionLabelKeys[action]))
        .join(", ");

    return (
        <li className="flex flex-wrap items-start justify-between gap-2 py-3">
            <div className="space-y-1">
                <p className="font-medium">{token.name}</p>
                <p className="text-xs text-muted-foreground">
                    {token.start ?? ""}… · {permissions}
                </p>
                <p className="text-xs text-muted-foreground">{description}</p>
            </div>
            <Button
                onClick={() => {
                    onDelete(token);
                }}
                size="sm"
                variant="ghost"
            >
                {translate("settings.tokenDelete")}
            </Button>
        </li>
    );
};

export { TokenListItem };
