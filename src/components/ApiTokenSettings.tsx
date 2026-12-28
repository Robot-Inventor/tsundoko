import type { ApiToken, CreatedApiToken } from "../lib/tagClient";
import { CreateTokenDialog, CreatedTokenDialog } from "./CreateTokenDialog";
import { DeleteTokenDialog, TokenListItem } from "./TokenList";
import { type ReactNode, useState } from "react";
import { Button } from "./ui/button";
import { ReauthenticateDialog } from "./ReauthenticateDialog";
import { useAccountContext } from "../hooks/useAccount";
import { useApiTokens } from "./useApiTokens";
import { useFreshSignIn } from "../hooks/useSessions";
import { useTranslation } from "react-i18next";

const ApiTokenSettings = (): ReactNode => {
    const { account } = useAccountContext();
    const { data: tokens, isError } = useApiTokens();
    const createAllowed = useFreshSignIn(account?.tokenCreatableUntil ?? "");
    const [createOpen, setCreateOpen] = useState(false);
    const [reauthOpen, setReauthOpen] = useState(false);
    const [created, setCreated] = useState<CreatedApiToken | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<ApiToken | null>(null);
    const { t: translate } = useTranslation();

    return (
        <section className="space-y-4">
            <div className="space-y-1">
                <h2 className="text-lg font-semibold">{translate("settings.tokenTitle")}</h2>
                <p className="text-sm text-muted-foreground">{translate("settings.tokenDescription")}</p>
            </div>
            {isError && (
                <p className="text-sm text-destructive" role="alert">
                    {translate("errors.token.loadFailed")}
                </p>
            )}
            {tokens && !tokens.length ? (
                <p className="text-sm text-muted-foreground">{translate("settings.tokenEmpty")}</p>
            ) : null}
            <ul className="divide-y">
                {tokens?.map((token) => (
                    <TokenListItem key={token.id} onDelete={setDeleteTarget} token={token} />
                ))}
            </ul>
            <Button
                onClick={() => {
                    if (createAllowed) {
                        setCreateOpen(true);
                    } else {
                        setReauthOpen(true);
                    }
                }}
                variant="outline"
            >
                {translate("settings.tokenCreate")}
            </Button>
            <ReauthenticateDialog
                onCancel={() => {
                    setReauthOpen(false);
                }}
                open={reauthOpen}
            />
            <CreateTokenDialog
                onClose={() => {
                    setCreateOpen(false);
                }}
                onCreated={setCreated}
                open={createOpen}
            />
            <CreatedTokenDialog
                onClose={() => {
                    setCreated(null);
                }}
                token={created}
            />
            <DeleteTokenDialog deleteTarget={deleteTarget} setDeleteTarget={setDeleteTarget} />
        </section>
    );
};

export { ApiTokenSettings };
