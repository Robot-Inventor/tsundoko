import type { AsyncMutation } from "../lib/mutationTypes";
import { authClient } from "../lib/authClient";
import { meClient } from "../lib/meClient";
import { queryKeys } from "../lib/queryKeys";
import { type } from "arktype";
import { useInvalidatingMutation } from "./useInvalidatingMutation";

const deleteErrorBody = type({
    error: {
        code: "string"
    }
});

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
        const response = await meClient.api.passkeys[":id"].$delete({
            param: {
                id
            }
        });

        if (response.ok) {
            return {
                ok: true
            };
        }

        const failure = deleteErrorBody(await response.json().catch(() => null));

        return {
            code: failure instanceof type.errors ? "" : failure.error.code,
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
