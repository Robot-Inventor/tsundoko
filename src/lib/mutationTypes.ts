// The narrow surface components use from a mutation, so hooks can state a readable return type
// without leaking the full generic UseMutationResult shape into their callers.
interface AsyncMutation<TData, TVariables> {
    isPending: boolean;
    mutateAsync: (variables: TVariables) => Promise<TData>;
}

export type { AsyncMutation };
