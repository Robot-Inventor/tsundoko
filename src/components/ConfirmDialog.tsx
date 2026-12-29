import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { Button } from "./ui/button";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

interface ConfirmDialogProps {
    busy: boolean;
    confirmLabel: string;
    description: string;
    onCancel: () => void;
    onClosed?: (() => void) | undefined;
    onConfirm: () => void;
    open: boolean;
    title: string;
    variant: "default" | "destructive";
}

const ConfirmDialog = ({
    busy,
    confirmLabel,
    description,
    onCancel,
    onClosed,
    onConfirm,
    open,
    title,
    variant
}: ConfirmDialogProps): ReactNode => {
    const { t: translate } = useTranslation();

    return (
        <Dialog
            onOpenChange={(nextOpen) => {
                if (!nextOpen && !busy) {
                    onCancel();
                }
            }}
            onOpenChangeComplete={(nextOpen) => {
                if (!nextOpen) {
                    onClosed?.();
                }
            }}
            open={open}
        >
            <DialogContent showCloseButton={!busy}>
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button disabled={busy} onClick={onCancel} type="button" variant="outline">
                        {translate("common.cancel")}
                    </Button>
                    <Button disabled={busy} onClick={onConfirm} type="button" variant={variant}>
                        {confirmLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

export { ConfirmDialog };
