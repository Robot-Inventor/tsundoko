import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AsyncMutation } from "../lib/mutationTypes";
import { authClient } from "../lib/authClient";
import { meClient } from "../lib/meClient";
import { queryKeys } from "../lib/queryKeys";
import { type } from "arktype";

const deleteErrorBody = type({
    error: {
        code: "string"
    }
});

type DeleteResult = { code: string; ok: false } | { ok: true };

// The ceremony results carry an error field; components only need to know whether it is set.
interface PasskeyCeremonyResult {
    error: unknown;
}

interface RenamePasskeyInput {
    id: string;
    name: string;
}

const useAddPasskey = (): AsyncMutation<PasskeyCeremonyResult, void> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: () => authClient.passkey.addPasskey(),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: queryKeys.passkeys });
        }
    });
};

const useRenamePasskey = (): AsyncMutation<PasskeyCeremonyResult, RenamePasskeyInput> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (input: RenamePasskeyInput) => authClient.passkey.updatePasskey(input),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: queryKeys.passkeys });
        }
    });
};

const useDeletePasskey = (): AsyncMutation<DeleteResult, string> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (id: string): Promise<DeleteResult> => {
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
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: queryKeys.passkeys });
        }
    });
};

export { useAddPasskey, useDeletePasskey, useRenamePasskey };
