import { type ReactNode, useState } from "react";
import type { ApiToken } from "../lib/tagClient";
import { DeleteTokenDialog } from "./DeleteTokenDialog";
import { SettingsListCard } from "./SettingsListCard";
import { TokenListItem } from "./TokenListItem";

const TokenList = ({
    emptyMessage,
    error,
    tokens
}: {
    emptyMessage: string;
    error?: string | null;
    tokens: ApiToken[] | undefined;
}): ReactNode => {
    const [deleteTarget, setDeleteTarget] = useState<ApiToken | null>(null);

    return (
        <>
            <SettingsListCard
                emptyMessage={emptyMessage}
                error={error}
                itemKey={(token) => token.id}
                items={tokens}
                renderItem={(token) => <TokenListItem onDelete={setDeleteTarget} token={token} />}
            />
            <DeleteTokenDialog deleteTarget={deleteTarget} setDeleteTarget={setDeleteTarget} />
        </>
    );
};

export { TokenList };
