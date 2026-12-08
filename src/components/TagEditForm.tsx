import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import type { ReactNode, RefObject } from "react";
import { Button } from "./ui/button";
import { TagColorField } from "./TagColorField";
import { TagNameField } from "./TagNameField";
import { Trash2Icon } from "lucide-react";
import { useTranslation } from "react-i18next";

const errorId = "tag-edit-error";

interface TagEditFormProps {
    busy: boolean;
    color: string | null;
    error: string;
    name: string;
    nameInput: RefObject<HTMLInputElement | null>;
    nameInvalid: boolean;
    onChangeColor: (color: string | null) => void;
    onChangeName: (name: string) => void;
    onClose: () => void;
    onDelete: () => void;
    onSubmit: () => void;
}

const TagEditForm = ({
    busy,
    color,
    error,
    name,
    nameInput,
    nameInvalid,
    onChangeColor,
    onChangeName,
    onClose,
    onDelete,
    onSubmit
}: TagEditFormProps): ReactNode => {
    const { t: translate } = useTranslation();

    return (
        <Dialog
            onOpenChange={(open) => {
                if (!open && !busy) {
                    onClose();
                }
            }}
            open
        >
            <DialogContent initialFocus={nameInput} showCloseButton={!busy}>
                <DialogHeader>
                    <DialogTitle>{translate("tag.editTitle")}</DialogTitle>
                </DialogHeader>
                <form
                    autoComplete="off"
                    className="space-y-4"
                    noValidate
                    onSubmit={(event) => {
                        event.preventDefault();
                        onSubmit();
                    }}
                >
                    <TagNameField
                        describedBy={error ? errorId : ""}
                        disabled={busy}
                        invalid={nameInvalid}
                        name={name}
                        nameInput={nameInput}
                        onChange={onChangeName}
                    />
                    <TagColorField color={color} disabled={busy} onChange={onChangeColor} />
                    {error ? (
                        <p className="text-sm wrap-anywhere text-destructive" id={errorId} role="alert">
                            {error}
                        </p>
                    ) : null}
                    <DialogFooter>
                        <Button
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20 sm:me-auto"
                            disabled={busy}
                            onClick={onDelete}
                            type="button"
                            variant="ghost"
                        >
                            <Trash2Icon aria-hidden="true" />
                            {translate("tag.delete")}
                        </Button>
                        <Button disabled={busy} onClick={onClose} type="button" variant="outline">
                            {translate("common.cancel")}
                        </Button>
                        <Button disabled={busy} type="submit">
                            {translate("common.save")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};

export { TagEditForm };
