import type { AsyncMutation } from "../lib/mutationTypes";
import { apiErrorCode } from "../lib/errorMessage";
import { authClient } from "../lib/authClient";
import { idParam } from "../lib/authFetch";
import { meClient } from "../lib/meClient";
import { queryKeys } from "../lib/queryKeys";
import { useInvalidatingMutation } from "./useInvalidatingMutation";

type DeleteResult = { code: string; ok: false } | { ok: true };

interface PasskeyCeremonyResult {
    error: unknown;
}

interface RenamePasskeyInput {
    id: string;
    name: string;
}

const useAddPasskey = (): AsyncMutation<PasskeyCeremonyResult, void> =>
    useInvalidatingMutation(queryKeys.passkeys, () => authClient.passkey.addPasskey());

const useRenamePasskey = (): AsyncMutation<PasskeyCeremonyResult, RenamePasskeyInput> =>
    useInvalidatingMutation(queryKeys.passkeys, (input: RenamePasskeyInput) => authClient.passkey.updatePasskey(input));

const deletePasskey = async (id: string): Promise<DeleteResult> => {
    try {
        const response = await meClient.api.passkeys[":id"].$delete(idParam(id));

        if (response.ok) {
            return {
                ok: true
            };
        }

        return {
            code: apiErrorCode(await response.json()),
            ok: false
        };
    } catch {
        return {
            code: "",
            ok: false
        };
    }
};

const useDeletePasskey = (): AsyncMutation<DeleteResult, string> =>
    useInvalidatingMutation(queryKeys.passkeys, deletePasskey);

export { useAddPasskey, useDeletePasskey, useRenamePasskey };
