import { type ReactNode, useRef, useState } from "react";
import { type TagChange, useTagEditorActions, useTagListContext } from "../hooks/useTagEditorActions";
import { type TagSummary, normalizeTagNames, tagNameKey } from "../lib/tags";
import { ConfirmDialog } from "./ConfirmDialog";
import { TagEditForm } from "./TagEditForm";
import { useTranslation } from "react-i18next";

interface TagEditDialogProps {
    onClose: () => void;
    onDeleted: (name: string) => void;
    onSaved: (change: TagChange) => void;
    tag: TagSummary;
}

// oxlint-disable-next-line max-lines-per-function
const TagEditDialog = ({ onClose, onDeleted, onSaved, tag }: TagEditDialogProps): ReactNode => {
    const [name, setName] = useState(tag.name);
    const [color, setColor] = useState(tag.color);
    const [nameInvalid, setNameInvalid] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [mergeName, setMergeName] = useState<string | null>(null);
    const nameInput = useRef<HTMLInputElement>(null);
    const tagList = useTagListContext();
    const { busy, deleteTag, error, pending, setError, saveTag } = useTagEditorActions({
        color,
        onClose,
        onDeleted,
        onSaved,
        tag
    });

    const { t: translate } = useTranslation();

    const submit = (): void => {
        const [nextName] = normalizeTagNames([name]) ?? [];

        if (!nextName) {
            setNameInvalid(true);
            setError(translate("errors.tag.invalidName"));
            nameInput.current?.focus();

            return;
        }

        setNameInvalid(false);
        setError("");

        const target = tagList.tags.find(
            (candidate) => candidate.id !== tag.id && tagNameKey(candidate.name) === tagNameKey(nextName)
        );

        if (target) {
            setMergeName(target.name);

            return;
        }

        void saveTag(nextName);
    };

    return (
        <>
            <TagEditForm
                busy={busy}
                color={color}
                error={error}
                name={name}
                nameInput={nameInput}
                nameInvalid={nameInvalid}
                onChangeColor={(next) => {
                    setColor(next);
                    setError("");
                }}
                onChangeName={(next) => {
                    setName(next);
                    setNameInvalid(false);
                    setError("");
                }}
                onClose={onClose}
                onDelete={() => {
                    setDeleteOpen(true);
                }}
                onSubmit={submit}
            />

            <ConfirmDialog
                busy={pending === "delete"}
                confirmLabel={translate("common.delete")}
                description={translate("tag.deleteDescription", { name: tag.name })}
                onCancel={() => {
                    setDeleteOpen(false);
                }}
                onConfirm={() => {
                    setDeleteOpen(false);
                    void deleteTag();
                }}
                open={deleteOpen}
                title={translate("tag.deleteTitle")}
                variant="destructive"
            />

            <ConfirmDialog
                busy={pending === "save"}
                confirmLabel={translate("tag.mergeConfirm")}
                description={translate("tag.mergeDescription", { name: mergeName ?? "" })}
                onCancel={() => {
                    setMergeName(null);
                }}
                onClosed={() => {
                    nameInput.current?.focus();
                }}
                onConfirm={() => {
                    setMergeName(null);
                    if (mergeName) {
                        void saveTag(mergeName);
                    }
                }}
                open={mergeName !== null}
                title={translate("tag.mergeTitle")}
                variant="default"
            />
        </>
    );
};

export { type TagChange, TagEditDialog };
