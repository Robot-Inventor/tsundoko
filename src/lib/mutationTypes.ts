interface AsyncMutation<TData, TVariables> {
    isPending: boolean;
    mutateAsync: (variables: TVariables) => Promise<TData>;
}

export type { AsyncMutation };
