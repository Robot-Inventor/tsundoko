import { ConfirmDialog } from "./ConfirmDialog";
import type { ReactNode } from "react";
import type { TagSummary } from "../lib/tags";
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

export { TagEditConfirmDialogs };
