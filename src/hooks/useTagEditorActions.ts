import type { TagMutationFailure, TagMutationResult } from "../lib/tagMutation";
import type { TagSummary } from "../lib/tags";
import { useState } from "react";
import { useTagMutations } from "./useTagMutations";
import { useTranslation } from "react-i18next";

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

interface TagEditorActionParams {
    color: string | null;
    onClose: () => void;
    onDeleted: (name: string) => void;
    onSaved: (change: TagChange) => void;
    tag: TagSummary;
}

interface TagEditorActions {
    busy: boolean;
    deleteTag: () => Promise<void>;
    error: string;
    pending: "save" | "delete" | null;
    saveTag: (nextName: string) => Promise<void>;
    setError: (error: string) => void;
}

const useTagEditorActions = ({ color, onClose, onDeleted, onSaved, tag }: TagEditorActionParams): TagEditorActions => {
    const [pending, setPending] = useState<"save" | "delete" | null>(null);
    const [error, setError] = useState("");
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

    const saveTag = (nextName: string): Promise<void> =>
        run(
            "save",
            () => tagMutations.update.mutateAsync({ color, id: tag.id, name: nextName }),
            () => {
                onSaved({ from: tag.name, to: nextName });
            }
        );

    const deleteTag = (): Promise<void> =>
        run(
            "delete",
            () => tagMutations.remove.mutateAsync(tag.id),
            () => {
                onDeleted(tag.name);
            }
        );

    return {
        busy,
        deleteTag,
        error,
        pending,
        saveTag,
        setError
    };
};

export { type TagChange, useTagEditorActions };
