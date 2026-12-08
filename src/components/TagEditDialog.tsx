// oxlint-disable import/max-dependencies -- The editor composes the form, confirmations, and mutation requests.

import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { type ReactNode, useRef, useState } from "react";
import type { TagMutationFailure, TagMutationResult } from "../lib/tagMutation";
import { type TagSummary, normalizeTagNames, tagNameKey } from "../lib/tags";
import { Button } from "./ui/button";
import { ConfirmDialog } from "./ConfirmDialog";
import { TagColorField } from "./TagColorField";
import { TagNameField } from "./TagNameField";
import { Trash2Icon } from "lucide-react";
import { useTagListContext } from "../hooks/useTagList";
import { useTagMutations } from "../hooks/useTagMutations";
import { useTranslation } from "react-i18next";

const errorId = "tag-edit-error";

const failureKeys = {
    invalid: "errors.tag.invalidName",
    mergeBlocked: "errors.tagRule.mergeBlocked",
    notFound: "errors.tag.notFound",
    rateLimit: "errors.rateLimit",
    save: "errors.tag.saveFailed"
} as const satisfies Record<TagMutationFailure, string>;

interface TagChange {
    from: string;
    to: string;
}

interface TagEditDialogProps {
    onClose: () => void;
    onDeleted: (name: string) => void;
    onSaved: (change: TagChange) => void;
    tag: TagSummary;
}

// oxlint-disable-next-line max-lines-per-function -- The editor's state and its save, merge, and delete paths share one source of truth.
const TagEditDialog = ({ onClose, onDeleted, onSaved, tag }: TagEditDialogProps): ReactNode => {
    const [name, setName] = useState(tag.name);
    const [color, setColor] = useState(tag.color);
    const [pending, setPending] = useState<"save" | "delete" | null>(null);
    const [error, setError] = useState("");
    const [nameInvalid, setNameInvalid] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [mergeName, setMergeName] = useState<string | null>(null);
    const nameInput = useRef<HTMLInputElement>(null);
    const tagList = useTagListContext();
    const tagMutations = useTagMutations();
    const { t: translate } = useTranslation();
    const busy = pending !== null;

    const run = async (
        kind: "save" | "delete",
        action: () => Promise<TagMutationResult>,
        onSuccess: () => void
    ): Promise<void> => {
        if (pending !== null) {
            return;
        }

        setPending(kind);
        setError("");

        try {
            const result = await action();

            if ("failure" in result) {
                setError(translate(failureKeys[result.failure]));
            } else {
                onSuccess();
                onClose();
            }
        } catch {
            // The dialog stays open when the request throws.
        }

        setPending(null);
    };

    const save = (nextName: string): Promise<void> =>
        run(
            "save",
            () => tagMutations.update.mutateAsync({ color, id: tag.id, name: nextName }),
            () => {
                onSaved({ from: tag.name, to: nextName });
            }
        );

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

        void save(nextName);
    };

    const remove = (): Promise<void> =>
        run(
            "delete",
            () => tagMutations.remove.mutateAsync(tag.id),
            () => {
                onDeleted(tag.name);
            }
        );

    return (
        <>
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
                            submit();
                        }}
                    >
                        <TagNameField
                            describedBy={error ? errorId : ""}
                            disabled={busy}
                            invalid={nameInvalid}
                            name={name}
                            nameInput={nameInput}
                            onChange={(next) => {
                                setName(next);
                                setNameInvalid(false);
                                setError("");
                            }}
                        />
                        <TagColorField
                            color={color}
                            disabled={busy}
                            onChange={(next) => {
                                setColor(next);
                                setError("");
                            }}
                        />
                        {error ? (
                            <p className="text-sm wrap-anywhere text-destructive" id={errorId} role="alert">
                                {error}
                            </p>
                        ) : null}
                        <DialogFooter>
                            <Button
                                className="text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20 sm:me-auto"
                                disabled={busy}
                                onClick={() => {
                                    setDeleteOpen(true);
                                }}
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

            <ConfirmDialog
                busy={pending === "delete"}
                confirmLabel={translate("common.delete")}
                description={translate("tag.deleteDescription", { name: tag.name })}
                onCancel={() => {
                    setDeleteOpen(false);
                }}
                onConfirm={() => {
                    setDeleteOpen(false);
                    void remove();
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
                    const target = mergeName;

                    setMergeName(null);

                    if (target) {
                        void save(target);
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
