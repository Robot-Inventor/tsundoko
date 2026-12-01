import type { PasskeySummary } from "../lib/passkey";
import { errorMessage } from "../lib/errorMessage";
import { meClient } from "../lib/meClient";
import { queryKeys } from "../lib/queryKeys";
import { type } from "arktype";
import { useQuery } from "@tanstack/react-query";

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

const fetchPasskeys = async (): Promise<PasskeySummary[]> => {
    const response: Response = await meClient.api.passkeys.$get();

    if (!response.ok) {
        throw new Error("Could not load passkeys.");
    }

    const parsed = passkeyList((await response.json()) as unknown);

    if (parsed instanceof type.errors) {
        throw new Error("Could not load passkeys.");
    }

    return parsed;
};

const usePasskeys = (): UsePasskeysResult => {
    const { data: passkeys, isError } = useQuery({
        queryFn: fetchPasskeys,
        queryKey: queryKeys.passkeys
    });

    return {
        error: isError ? errorMessage("passkey.loadFailed") : null,
        passkeys: passkeys ?? null
    };
};

export { usePasskeys };
