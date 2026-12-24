import { type AsyncMutation, queryKeys } from "../lib/client";
import { type CreateTokenRequest, type CreatedApiToken, createToken, deleteToken } from "../lib/tagClient";
import { useInvalidatingMutation } from "./useAccount";

const useCreateToken = (): AsyncMutation<CreatedApiToken, CreateTokenRequest> =>
    useInvalidatingMutation(queryKeys.tokens, createToken);

const useDeleteToken = (): AsyncMutation<void, string> => useInvalidatingMutation(queryKeys.tokens, deleteToken);

export { useCreateToken, useDeleteToken };
