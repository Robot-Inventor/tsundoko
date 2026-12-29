import type { Account, CreatedApiToken } from "../lib/tagClient";
import { CreateTokenDialog, CreatedTokenDialog } from "./CreateTokenDialog";
import { type ReactNode, useState } from "react";
import { Button } from "./ui/button";
import { ReauthenticateDialog } from "./ReauthenticateDialog";
import { TokenList } from "./TokenList";
import { useApiTokens } from "./useApiTokens";
import { useFreshSignIn } from "../hooks/useSessions";
import { useTranslation } from "react-i18next";

const ApiTokenSettings = ({ account }: { account: Account }): ReactNode => {
    const { data: tokens, isError } = useApiTokens();
    const createAllowed = useFreshSignIn(account.tokenCreatableUntil);
    const [createOpen, setCreateOpen] = useState(false);
    const [reauthOpen, setReauthOpen] = useState(false);
    const [created, setCreated] = useState<CreatedApiToken | null>(null);
    const { t: translate } = useTranslation();

    return (
        <>
            <TokenList
                emptyMessage={translate("settings.tokenEmpty")}
                error={isError ? translate("errors.token.loadFailed") : null}
                tokens={tokens}
            />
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
        </>
    );
};

export { ApiTokenSettings };
