import {
    type TagMutationResult,
    type TagRulesApplyResult,
    type TagRulesUpdateInput,
    fetchTagRules,
    requestTagRulesApply,
    requestTagRulesUpdate
} from "../lib/tagMutation";
import { type UseQueryResult, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AsyncMutation } from "../lib/mutationTypes";
import type { TagRuleCondition } from "../lib/tagRuleMatcher";
import { queryKeys } from "../lib/queryKeys";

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

export { useTagRules };
