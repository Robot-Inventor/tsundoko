import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { Button } from "./ui/button";
import type { ReactNode } from "react";
import type { TFunction } from "i18next";
import { TagInput } from "./TagInput";

interface ShareConfirmDialogProps {
    onCancel: () => void;
    onConfirm: () => void;
    setTagNames: (tagNames: string[]) => void;
    tagNames: string[];
    translate: TFunction;
    urls: string[];
}

const ShareConfirmDialog = ({
    onCancel,
    onConfirm,
    setTagNames,
    tagNames,
    translate,
    urls
}: ShareConfirmDialogProps): ReactNode => (
    <Dialog
        onOpenChange={(nextOpen) => {
            if (!nextOpen) {
                onCancel();
            }
        }}
        open
    >
        <DialogContent>
            <DialogHeader>
                <DialogTitle>{translate("share.confirmTitle")}</DialogTitle>
                <DialogDescription>{translate("share.confirmDescription", { count: urls.length })}</DialogDescription>
            </DialogHeader>
            <ul className="max-h-60 space-y-1 overflow-y-auto">
                {urls.map((url) => (
                    <li className="wrap-anywhere" key={url}>
                        {url}
                    </li>
                ))}
            </ul>
            <TagInput onChange={setTagNames} value={tagNames} />
            <DialogFooter>
                <Button onClick={onCancel} type="button" variant="outline">
                    {translate("common.cancel")}
                </Button>
                <Button onClick={onConfirm} type="button">
                    {translate("common.add")}
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
);

export { ShareConfirmDialog };
