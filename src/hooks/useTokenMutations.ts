import {
    type ApiToken,
    type CreateTokenRequest,
    type CreatedApiToken,
    type UpdateTokenRequest,
    createToken,
    deleteToken,
    updateToken
} from "../lib/tagClient";
import type { AsyncMutation } from "../lib/client";
import { queryKeys } from "../lib/query";
import { useInvalidatingMutation } from "./useAccount";

const useCreateToken = (): AsyncMutation<CreatedApiToken, CreateTokenRequest> =>
    useInvalidatingMutation(queryKeys.tokens, createToken);

const useUpdateToken = (): AsyncMutation<ApiToken, { id: string } & UpdateTokenRequest> =>
    useInvalidatingMutation(queryKeys.tokens, ({ id, ...input }: { id: string } & UpdateTokenRequest) =>
        updateToken(id, input)
    );

const useDeleteToken = (): AsyncMutation<void, string> => useInvalidatingMutation(queryKeys.tokens, deleteToken);

export { useCreateToken, useDeleteToken, useUpdateToken };
