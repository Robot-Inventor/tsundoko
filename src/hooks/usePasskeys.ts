import type { PasskeySummary } from "../lib/passkey";
import { meClient } from "../lib/meClient";
import { queryKeys } from "../lib/queryKeys";
import { type } from "arktype";
import { useValidatedApiQuery } from "./useValidatedApiQuery";

const passkeyList = type({
    createdAt: "string | null",
    id: "string",
    lastUsedAt: "string | null",
    name: "string"
}).array();

interface UsePasskeysResult {
    error: string | null;
    passkeys: PasskeySummary[] | null;
}

const usePasskeys = (): UsePasskeysResult => {
    const { data, error } = useValidatedApiQuery({
        errorCode: "passkey.loadFailed",
        queryKey: queryKeys.passkeys,
        request: () => meClient.api.passkeys.$get(),
        schema: passkeyList
    });

    return {
        error,
        passkeys: data
    };
};

export { usePasskeys };
