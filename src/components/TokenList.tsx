import { type ReactNode, useState } from "react";
import type { ApiToken } from "../lib/tagClient";
import { DeleteTokenDialog } from "./DeleteTokenDialog";
import { TokenListItem } from "./TokenListItem";

const TokenList = ({ tokens }: { tokens: ApiToken[] | undefined }): ReactNode => {
    const [deleteTarget, setDeleteTarget] = useState<ApiToken | null>(null);

    return (
        <>
            <ul className="divide-y">
                {tokens?.map((token) => (
                    <TokenListItem key={token.id} onDelete={setDeleteTarget} token={token} />
                ))}
            </ul>
            <DeleteTokenDialog deleteTarget={deleteTarget} setDeleteTarget={setDeleteTarget} />
        </>
    );
};

export { TokenList };
