import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { type ReactNode, useRef, useState } from "react";
import type { Bookmark } from "../lib/bookmark";
import { Button } from "./ui/button";
import { Input } from "./ui/Input";
import { TagInput } from "./TagInput";
import { useEditBookmarkSave } from "../hooks/useEditBookmarkSave";
import { useTranslation } from "react-i18next";
import { useUpdateBookmark } from "../hooks/useBookmarkMutations";

const errorId = "edit-bookmark-error";
const titleInputId = "edit-bookmark-title";

interface EditBookmarkDialogProps {
    bookmark: Bookmark;
    onOpenChange: (open: boolean) => void;
    open: boolean;
}

const EditBookmarkDialog = ({ bookmark, onOpenChange, open }: EditBookmarkDialogProps): ReactNode => {
    const [title, setTitle] = useState(bookmark.title);
    const [tagNames, setTagNames] = useState(bookmark.tags);
    const [error, setError] = useState("");
    const [titleInvalid, setTitleInvalid] = useState(false);
    const titleInput = useRef<HTMLInputElement>(null);
    const [wasOpen, setWasOpen] = useState(open);
    const save = useEditBookmarkSave({
        bookmark,
        onOpenChange,
        setError,
        setInvalid: setTitleInvalid,
        tagNames,
        title,
        titleInput
    });

    const updateBookmark = useUpdateBookmark();
    const saving = updateBookmark.isPending;
    const { t: translate } = useTranslation();

    if (open !== wasOpen) {
        setWasOpen(open);

        if (open) {
            setTitle(bookmark.title);
            setTagNames(bookmark.tags);
            setError("");
            setTitleInvalid(false);
        }
    }

    return (
        <Dialog
            onOpenChange={(nextOpen) => {
                if (!nextOpen && saving) {
                    return;
                }

                onOpenChange(nextOpen);
            }}
            open={open}
        >
            <DialogContent initialFocus={titleInput} showCloseButton={!saving}>
                <DialogHeader>
                    <DialogTitle>{translate("bookmark.editTitle")}</DialogTitle>
                </DialogHeader>
                <form
                    className="space-y-4"
                    noValidate
                    onSubmit={(event) => {
                        event.preventDefault();
                        void save();
                    }}
                >
                    <div className="space-y-1">
                        <label className="block text-sm font-medium" htmlFor={titleInputId}>
                            {translate("bookmark.titleLabel")}
                        </label>
                        <Input
                            aria-describedby={error ? errorId : ""}
                            aria-invalid={titleInvalid}
                            id={titleInputId}
                            onChange={(event) => {
                                setTitle(event.currentTarget.value);
                                setTitleInvalid(false);
                                setError("");
                            }}
                            readOnly={saving}
                            ref={titleInput}
                            required
                            value={title}
                        />
                    </div>
                    <TagInput disabled={saving} onChange={setTagNames} value={tagNames} />
                    {error ? (
                        <p className="text-sm wrap-anywhere text-destructive" id={errorId} role="alert">
                            {error}
                        </p>
                    ) : null}
                    <DialogFooter>
                        <Button
                            disabled={saving}
                            onClick={() => {
                                onOpenChange(false);
                            }}
                            type="button"
                            variant="outline"
                        >
                            {translate("common.cancel")}
                        </Button>
                        <Button disabled={saving} type="submit">
                            {translate("common.save")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};

export { EditBookmarkDialog };
