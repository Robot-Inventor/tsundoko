import { type ReactNode, useState } from "react";
import type { ApiToken } from "../lib/tagClient";
import { DeleteTokenDialog } from "./DeleteTokenDialog";
import { SettingsListCard } from "./SettingsListCard";
import { TokenEditDialog } from "./TokenEditDialog";
import { TokenListItem } from "./TokenListItem";

const TokenList = ({
    editAllowed,
    emptyMessage,
    error,
    onReauthenticate,
    tokens
}: {
    editAllowed: boolean;
    emptyMessage: string;
    error?: string | null;
    onReauthenticate: () => void;
    tokens: ApiToken[] | undefined;
}): ReactNode => {
    const [deleteTarget, setDeleteTarget] = useState<ApiToken | null>(null);
    const [editTarget, setEditTarget] = useState<ApiToken | null>(null);

    return (
        <>
            <SettingsListCard
                emptyMessage={emptyMessage}
                error={error}
                itemKey={(token) => token.id}
                items={tokens}
                renderItem={(token) => (
                    <TokenListItem
                        editAllowed={editAllowed}
                        onDelete={setDeleteTarget}
                        onEdit={setEditTarget}
                        onReauthenticate={onReauthenticate}
                        token={token}
                    />
                )}
            />
            <DeleteTokenDialog deleteTarget={deleteTarget} setDeleteTarget={setDeleteTarget} />
            {editTarget && (
                <TokenEditDialog
                    onClose={() => {
                        setEditTarget(null);
                    }}
                    token={editTarget}
                />
            )}
        </>
    );
};

export { TokenList };
