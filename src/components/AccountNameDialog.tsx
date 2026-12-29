import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { type ReactNode, useState } from "react";
import { Button } from "./ui/button";
import { FormError } from "./FormError";
import { Input } from "./ui/Input";
import { notifySuccess } from "../lib/client";
import { useTranslation } from "react-i18next";
import { useUpdateAccountName } from "../hooks/useAccount";

const AccountNameDialog = ({
    accountName,
    onClose,
    open
}: {
    accountName: string;
    onClose: () => void;
    open: boolean;
}): ReactNode => {
    const updateName = useUpdateAccountName();
    const [wasOpen, setWasOpen] = useState(open);
    const [name, setName] = useState(accountName);
    const [nameError, setNameError] = useState<string | null>(null);
    const { t: translate } = useTranslation();

    if (open !== wasOpen) {
        setWasOpen(open);

        if (open) {
            setName(accountName);
            setNameError(null);
        }
    }

    const saveName = async (): Promise<void> => {
        setNameError(null);

        try {
            await updateName.mutateAsync(name.trim());
            notifySuccess(translate("settings.saveSuccess"));
            onClose();
        } catch {
            setNameError(translate("settings.usernameSaveFailed"));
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
                    <DialogTitle>{translate("settings.usernameEditTitle")}</DialogTitle>
                </DialogHeader>
                <form
                    className="space-y-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void saveName();
                    }}
                >
                    <Input
                        aria-label={translate("auth.usernameLabel")}
                        autoComplete="nickname"
                        onChange={(event) => {
                            setName(event.target.value);
                        }}
                        required
                        value={name}
                    />
                    <FormError>{nameError}</FormError>
                    <DialogFooter>
                        <Button onClick={onClose} type="button" variant="outline">
                            {translate("common.cancel")}
                        </Button>
                        <Button
                            disabled={updateName.isPending || name.trim() === "" || name.trim() === accountName}
                            type="submit"
                        >
                            {translate("common.save")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};

export { AccountNameDialog };
