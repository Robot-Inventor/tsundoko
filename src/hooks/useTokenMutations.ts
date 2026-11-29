import { type CreatedApiToken, createToken, deleteToken } from "../lib/tokenClient";
import { type QueryClient, useMutation, useQueryClient } from "@tanstack/react-query";
import type { AsyncMutation } from "../lib/mutationTypes";
import type { TokenPermissions } from "../lib/tokenPermissions";
import { queryKeys } from "../lib/queryKeys";

interface CreateTokenInput {
    expiresInDays: number | null;
    name: string;
    permissions: TokenPermissions;
}

const invalidateTokens = (queryClient: QueryClient): void => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.tokens });
};

const useCreateToken = (): AsyncMutation<CreatedApiToken, CreateTokenInput> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (input: CreateTokenInput) => createToken(input),
        onSuccess: () => {
            invalidateTokens(queryClient);
        }
    });
};

const useDeleteToken = (): AsyncMutation<void, string> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (id: string) => {
            await deleteToken(id);
        },
        onSuccess: () => {
            invalidateTokens(queryClient);
        }
    });
};

export { useCreateToken, useDeleteToken };
