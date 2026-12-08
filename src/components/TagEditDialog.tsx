import { type ReactNode, useRef, useState } from "react";
import { type TagChange, useTagEditorActions } from "../hooks/useTagEditorActions";
import { type TagSummary, normalizeTagNames, tagNameKey } from "../lib/tags";
import { ConfirmDialog } from "./ConfirmDialog";
import { TagEditForm } from "./TagEditForm";
import { useTagListContext } from "../hooks/useTagList";
import { useTranslation } from "react-i18next";

interface TagEditConfirmDialogsProps {
    deleteOpen: boolean;
    mergeName: string | null;
    onCloseDelete: () => void;
    onCloseMerge: () => void;
    onConfirmDelete: () => void;
    onConfirmMerge: (target: string | null) => void;
    onMergeClosed: () => void;
    pending: "save" | "delete" | null;
    tag: TagSummary;
}

const TagEditConfirmDialogs = ({
    deleteOpen,
    mergeName,
    onCloseDelete,
    onCloseMerge,
    onConfirmDelete,
    onConfirmMerge,
    onMergeClosed,
    pending,
    tag
}: TagEditConfirmDialogsProps): ReactNode => {
    const { t: translate } = useTranslation();

    return (
        <>
            <ConfirmDialog
                busy={pending === "delete"}
                confirmLabel={translate("common.delete")}
                description={translate("tag.deleteDescription", { name: tag.name })}
                onCancel={onCloseDelete}
                onConfirm={onConfirmDelete}
                open={deleteOpen}
                title={translate("tag.deleteTitle")}
                variant="destructive"
            />

            <ConfirmDialog
                busy={pending === "save"}
                confirmLabel={translate("tag.mergeConfirm")}
                description={translate("tag.mergeDescription", { name: mergeName ?? "" })}
                onCancel={onCloseMerge}
                onClosed={onMergeClosed}
                onConfirm={() => {
                    onConfirmMerge(mergeName);
                }}
                open={mergeName !== null}
                title={translate("tag.mergeTitle")}
                variant="default"
            />
        </>
    );
};

interface TagEditDialogProps {
    onClose: () => void;
    onDeleted: (name: string) => void;
    onSaved: (change: TagChange) => void;
    tag: TagSummary;
}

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

            <TagEditConfirmDialogs
                deleteOpen={deleteOpen}
                mergeName={mergeName}
                onCloseDelete={() => {
                    setDeleteOpen(false);
                }}
                onCloseMerge={() => {
                    setMergeName(null);
                }}
                onConfirmDelete={() => {
                    setDeleteOpen(false);
                    void deleteTag();
                }}
                onConfirmMerge={(target) => {
                    setMergeName(null);

                    if (target) {
                        void saveTag(target);
                    }
                }}
                onMergeClosed={() => {
                    nameInput.current?.focus();
                }}
                pending={pending}
                tag={tag}
            />
        </>
    );
};

export { type TagChange, TagEditDialog };
