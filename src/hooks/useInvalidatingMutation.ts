import { type QueryKey, useMutation, useQueryClient } from "@tanstack/react-query";
import type { AsyncMutation } from "../lib/mutationTypes";

const useInvalidatingMutation = <TData, TVariables>(
    queryKey: QueryKey,
    mutationFn: (variables: TVariables) => Promise<TData>
): AsyncMutation<TData, TVariables> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn,
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey });
        }
    });
};

export { useInvalidatingMutation };
