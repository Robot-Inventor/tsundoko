import { type AsyncMutation, queryKeys } from "../lib/client";
import {
    type TagMutationFailure,
    type TagMutationResult,
    type TagRulesApplyResult,
    type TagRulesUpdateInput,
    type TagUpdateInput,
    fetchTagRules,
    requestTagDelete,
    requestTagRulesApply,
    requestTagRulesUpdate,
    requestTagUpdate,
    tagClient
} from "../lib/tagClient";
import type { TagRuleCondition, TagSummary } from "../lib/tags";
import { type UseQueryResult, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useState } from "react";
import { useTranslation } from "react-i18next";

interface TagListState {
    tags: TagSummary[];
}

const fetchTags = async (): Promise<TagSummary[]> => {
    const response = await tagClient.api.tags.$get();

    if (!response.ok) {
        throw new Error("Could not load tags.");
    }

    return (await response.json()).toSorted((left, right) => left.name.localeCompare(right.name));
};

const useTagList = (): TagListState => {
    const { data: tags } = useQuery({
        queryFn: fetchTags,
        queryKey: queryKeys.tags
    });

    return {
        tags: tags ?? []
    };
};

const TagListContext = createContext<TagListState | null>(null);

const useTagListContext = (): TagListState => {
    const context = useContext(TagListContext);

    if (!context) {
        throw new Error("useTagListContext requires the tag list context from AppLayout.");
    }

    return context;
};

interface TagRules {
    apply: AsyncMutation<TagRulesApplyResult, string>;
    rules: UseQueryResult<TagRuleCondition[]>;
    save: AsyncMutation<TagMutationResult, TagRulesUpdateInput>;
}

const useTagRules = (id: string): TagRules => {
    const queryClient = useQueryClient();

    const onSuccess = async (result: TagMutationResult): Promise<void> => {
        if ("ok" in result) {
            await queryClient.invalidateQueries({ queryKey: queryKeys.tags });
            await queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkLists });
        }
    };

    return {
        apply: useMutation({ mutationFn: requestTagRulesApply, onSuccess }),
        rules: useQuery({ queryFn: () => fetchTagRules(id), queryKey: queryKeys.tagRules(id) }),
        save: useMutation({ mutationFn: requestTagRulesUpdate, onSuccess })
    };
};

interface TagMutations {
    remove: AsyncMutation<TagMutationResult, string>;
    update: AsyncMutation<TagMutationResult, TagUpdateInput>;
}

const useTagMutations = (): TagMutations => {
    const queryClient = useQueryClient();

    const invalidateTagConsumers = (result: TagMutationResult): void => {
        if (!("ok" in result)) {
            return;
        }

        void queryClient.invalidateQueries({ queryKey: queryKeys.tags });
        void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkLists });
        void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkContents });
    };

    return {
        remove: useMutation({
            mutationFn: requestTagDelete,
            onSuccess: invalidateTagConsumers
        }),
        update: useMutation({
            mutationFn: requestTagUpdate,
            onSuccess: invalidateTagConsumers
        })
    };
};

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

export { type TagChange, TagListContext, useTagEditorActions, useTagList, useTagListContext, useTagRules };
