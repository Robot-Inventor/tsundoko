import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { type ReactNode, useState } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/Input";
import { authErrorMessage } from "../lib/errorMessage";
import { toPasskeyError } from "../lib/passkey";
import { useRenamePasskey } from "../hooks/usePasskeyMutations";
import { useTranslation } from "react-i18next";

interface PasskeyRenameDialogProps {
    onClose: () => void;
    open: boolean;
    passkeyId: string;
    passkeyName: string;
}

const PasskeyRenameDialog = ({ onClose, open, passkeyId, passkeyName }: PasskeyRenameDialogProps): ReactNode => {
    const renamePasskey = useRenamePasskey();
    const [wasOpen, setWasOpen] = useState(open);
    const [renameValue, setRenameValue] = useState(passkeyName);
    const [renameError, setRenameError] = useState<string | null>(null);
    const { t: translate } = useTranslation();

    if (open !== wasOpen) {
        setWasOpen(open);

        if (open) {
            setRenameValue(passkeyName);
            setRenameError(null);
        }
    }

    const saveName = async (): Promise<void> => {
        setRenameError(null);

        try {
            const result = await renamePasskey.mutateAsync({ id: passkeyId, name: renameValue.trim() });

            if (result.error) {
                setRenameError(authErrorMessage(toPasskeyError(result.error), "passkey.saveFailed"));
            } else {
                onClose();
            }
        } catch {
            setRenameError(translate("errors.passkey.saveFailed"));
        }
    };

    return (
        <Dialog
            onOpenChange={(nextOpen) => {
                if (!nextOpen) {
                    onClose();
                }
            }}
            open={open}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{translate("passkey.renameTitle")}</DialogTitle>
                </DialogHeader>
                <form
                    className="space-y-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void saveName();
                    }}
                >
                    <Input
                        aria-label={translate("passkey.nameLabel")}
                        onChange={(event) => {
                            setRenameValue(event.target.value);
                        }}
                        required
                        value={renameValue}
                    />
                    {renameError ? (
                        <p className="text-sm text-destructive" role="alert">
                            {renameError}
                        </p>
                    ) : null}
                    <DialogFooter>
                        <Button onClick={onClose} type="button" variant="outline">
                            {translate("common.cancel")}
                        </Button>
                        <Button disabled={renamePasskey.isPending || renameValue.trim() === ""} type="submit">
                            {translate("common.save")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};

export { PasskeyRenameDialog };
