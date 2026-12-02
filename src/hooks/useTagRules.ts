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

    // ルール保存・適用のどちらもタグ一覧(件数)とブックマーク一覧の表示を変えうる。
    const invalidate = async (): Promise<void> => {
        await queryClient.invalidateQueries({ queryKey: queryKeys.tags });
        await queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkLists });
    };

    const onSettled = async (result: TagRulesApplyResult | TagMutationResult): Promise<void> => {
        if ("ok" in result) {
            await invalidate();
        }
    };

    return {
        apply: useMutation({
            mutationFn: (targetId: string) => requestTagRulesApply(targetId),
            onSuccess: onSettled
        }),
        rules: useQuery({ queryFn: () => fetchTagRules(id), queryKey: queryKeys.tagRules(id) }),
        save: useMutation({
            mutationFn: (input: TagRulesUpdateInput) => requestTagRulesUpdate(input),
            onSuccess: onSettled
        })
    };
};

export { useTagRules };
