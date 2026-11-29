import { type TagMutationResult, type TagUpdateInput, requestTagDelete, requestTagUpdate } from "../lib/tagMutation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AsyncMutation } from "../lib/mutationTypes";
import { queryKeys } from "../lib/queryKeys";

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

export { useTagMutations };
