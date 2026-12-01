import { type CreateTokenRequest, type CreatedApiToken, createToken, deleteToken } from "../lib/tokenClient";
import type { AsyncMutation } from "../lib/mutationTypes";
import { queryKeys } from "../lib/queryKeys";
import { useInvalidatingMutation } from "./useInvalidatingMutation";

const useCreateToken = (): AsyncMutation<CreatedApiToken, CreateTokenRequest> =>
    useInvalidatingMutation(queryKeys.tokens, createToken);

const useDeleteToken = (): AsyncMutation<void, string> => useInvalidatingMutation(queryKeys.tokens, deleteToken);

export { useCreateToken, useDeleteToken };
