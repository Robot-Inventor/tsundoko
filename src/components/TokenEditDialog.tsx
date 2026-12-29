import { type ApiToken, TokenRequestError } from "../lib/tagClient";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { type ReactNode, useState } from "react";
import { type TokenAction, normalizeTokenPermissions, toggleTokenAction } from "../lib/tokenPermissions";
import { TokenNameField, TokenPermissionFields } from "./TokenFields";
import { Button } from "./ui/button";
import { FormError } from "./FormError";
import { notifySuccess } from "../lib/client";
import { useTranslation } from "react-i18next";
import { useUpdateToken } from "../hooks/useTokenMutations";

const TokenEditDialog = ({ onClose, token }: { onClose: () => void; token: ApiToken }): ReactNode => {
    const updateToken = useUpdateToken();
    const [name, setName] = useState(token.name ?? "");
    const [actions, setActions] = useState<TokenAction[]>(token.permissions.bookmarks);
    const [error, setError] = useState<string | null>(null);
    const { t: translate } = useTranslation();

    const submit = async (): Promise<void> => {
        if (!actions.length) {
            setError(translate("settings.tokenPermissionsRequired"));

            return;
        }

        setError(null);

        try {
            await updateToken.mutateAsync({
                id: token.id,
                name: name.trim(),
                permissions: normalizeTokenPermissions(actions)
            });

            notifySuccess(translate("settings.tokenUpdated"));
            onClose();
        } catch (failure) {
            setError(
                failure instanceof TokenRequestError && failure.code === "token.reauthenticate"
                    ? translate("errors.token.reauthenticate")
                    : translate("errors.token.saveFailed")
            );
        }
    };

    return (
        <Dialog
            onOpenChange={(nextOpen) => {
                if (!nextOpen) {
                    onClose();
                }
            }}
            open
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{translate("settings.tokenEditTitle")}</DialogTitle>
                </DialogHeader>
                <form
                    className="space-y-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void submit();
                    }}
                >
                    <TokenNameField name={name} setName={setName} />
                    <TokenPermissionFields
                        actions={actions}
                        toggleAction={(action, checked) => {
                            setActions((previous) => toggleTokenAction(previous, action, checked));
                        }}
                    />
                    <FormError>{error}</FormError>
                    <DialogFooter>
                        <Button onClick={onClose} type="button" variant="outline">
                            {translate("common.cancel")}
                        </Button>
                        <Button disabled={updateToken.isPending || name.trim() === ""} type="submit">
                            {translate("common.save")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};

export { TokenEditDialog };
