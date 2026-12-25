import * as tag from "../lib/tagClient";
import { type AsyncMutation, queryKeys } from "../lib/client";
import type { TagRuleCondition, TagSummary } from "../lib/tags";
import { type UseQueryResult, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useState } from "react";
import { useTranslation } from "react-i18next";

const useTagList = (): { tags: TagSummary[] } => {
    const { data: tags } = useQuery({
        queryFn: async (): Promise<TagSummary[]> => {
            const response = await tag.tagClient.api.tags.$get();
            if (!response.ok) throw new Error("Could not load tags.");

            return (await response.json()).toSorted((left, right) => left.name.localeCompare(right.name));
        },
        queryKey: queryKeys.tags
    });

    return {
        tags: tags ?? []
    };
};

const TagListContext = createContext<{ tags: TagSummary[] } | null>(null);

const useTagListContext = (): { tags: TagSummary[] } => {
    const context = useContext(TagListContext);

    if (!context) throw new Error("useTagListContext requires the tag list context from AppLayout.");

    return context;
};

interface TagRules {
    apply: AsyncMutation<tag.TagRulesApplyResult, string>;
    rules: UseQueryResult<TagRuleCondition[]>;
    save: AsyncMutation<tag.TagMutationResult, tag.TagRulesUpdateInput>;
}

const useTagRules = (id: string): TagRules => {
    const queryClient = useQueryClient();

    const onSuccess = async (result: tag.TagMutationResult): Promise<void> => {
        if (!("ok" in result)) return;

        await queryClient.invalidateQueries({ queryKey: queryKeys.tags });
        await queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkLists });
    };

    return {
        apply: useMutation({ mutationFn: tag.requestTagRulesApply, onSuccess }),
        rules: useQuery({ queryFn: () => tag.fetchTagRules(id), queryKey: queryKeys.tagRules(id) }),
        save: useMutation({ mutationFn: tag.requestTagRulesUpdate, onSuccess })
    };
};

const failureKeys = {
    invalid: "errors.tag.invalidName",
    mergeBlocked: "errors.tagRule.mergeBlocked",
    notFound: "errors.tag.notFound",
    rateLimit: "errors.rateLimit",
    save: "errors.tag.saveFailed"
} as const satisfies Record<tag.TagMutationFailure, string>;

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

const useTagEditorActions = (options: TagEditorActionParams): TagEditorActions => {
    const { color, onClose, onDeleted, onSaved, tag: currentTag } = options;
    const [pending, setPending] = useState<"save" | "delete" | null>(null);
    const [error, setError] = useState("");
    const queryClient = useQueryClient();
    const invalidate = (result: tag.TagMutationResult): void => {
        if (!("ok" in result)) return;

        void queryClient.invalidateQueries({ queryKey: queryKeys.tags });
        void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkLists });
        void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkContents });
    };

    const removeMutation = useMutation({ mutationFn: tag.requestTagDelete, onSuccess: invalidate });
    const updateMutation = useMutation({ mutationFn: tag.requestTagUpdate, onSuccess: invalidate });
    const { t: translate } = useTranslation();

    const run = async (kind: "save" | "delete", nextName = ""): Promise<void> => {
        if (pending !== null) return;

        setPending(kind);
        setError("");

        try {
            const result =
                kind === "save"
                    ? await updateMutation.mutateAsync({ color, id: currentTag.id, name: nextName })
                    : await removeMutation.mutateAsync(currentTag.id);

            if ("failure" in result) {
                setError(translate(failureKeys[result.failure]));
            } else {
                if (kind === "save") {
                    onSaved({ from: currentTag.name, to: nextName });
                } else {
                    onDeleted(currentTag.name);
                }

                onClose();
            }
        } catch {
            // The dialog stays open when the request throws.
        }

        setPending(null);
    };

    const saveTag = (nextName: string): Promise<void> => run("save", nextName);
    const deleteTag = (): Promise<void> => run("delete");

    return {
        busy: pending !== null,
        deleteTag,
        error,
        pending,
        saveTag,
        setError
    };
};

export { useTagList, TagListContext, useTagListContext, useTagRules, type TagChange, useTagEditorActions };
