import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { Button } from "./ui/button";
import type { CreatedApiToken } from "../lib/tokenClient";
import type { ReactNode } from "react";
import { TokenExpiryFields } from "./TokenExpiryFields";
import { TokenNameField } from "./TokenNameField";
import { TokenPermissionFields } from "./TokenPermissionFields";
import { useTokenCreation } from "./useTokenCreation";
import { useTranslation } from "react-i18next";

interface CreateTokenDialogProps {
    onClose: () => void;
    onCreated: (token: CreatedApiToken) => void;
    open: boolean;
}

const CreateTokenDialog = ({ onClose, onCreated, open }: CreateTokenDialogProps): ReactNode => {
    const {
        actions,
        customDays,
        daysInvalid,
        error,
        expiry,
        name,
        reset,
        saving,
        setCustomDays,
        setExpiry,
        setName,
        submit,
        toggleAction
    } = useTokenCreation({ onClose, onCreated });

    const { t: translate } = useTranslation();

    const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>): void => {
        event.preventDefault();
        void submit();
    };

    return (
        <Dialog
            onOpenChange={(nextOpen) => {
                if (!nextOpen) {
                    reset();
                    onClose();
                }
            }}
            open={open}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{translate("settings.tokenCreate")}</DialogTitle>
                    <DialogDescription>{translate("settings.tokenDescription")}</DialogDescription>
                </DialogHeader>
                <form className="space-y-4" onSubmit={handleSubmit}>
                    <TokenNameField name={name} setName={setName} />
                    <TokenPermissionFields actions={actions} toggleAction={toggleAction} />
                    <TokenExpiryFields
                        customDays={customDays}
                        expiry={expiry}
                        setCustomDays={setCustomDays}
                        setExpiry={setExpiry}
                    />
                    {error ? (
                        <p className="text-sm text-destructive" role="alert">
                            {error}
                        </p>
                    ) : null}
                    <DialogFooter>
                        <Button
                            onClick={() => {
                                reset();
                                onClose();
                            }}
                            type="button"
                            variant="outline"
                        >
                            {translate("common.cancel")}
                        </Button>
                        <Button disabled={saving || name.trim() === "" || daysInvalid} type="submit">
                            {translate("settings.tokenCreate")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};

export { CreateTokenDialog };
