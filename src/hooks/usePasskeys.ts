import { type AsyncMutation, authClient, idParam, notifyError, notifySuccess, queryKeys } from "../lib/client";
import { type PasskeyError, type PasskeySummary, toPasskeyError } from "../lib/passkey";
import { apiErrorCode, authErrorMessage } from "../lib/i18n";
import { meClient } from "../lib/tagClient";
import { type } from "arktype";
import { useFreshSignIn } from "./useSessions";
import { useInvalidatingMutation } from "./useAccount";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useValidatedApiQuery } from "./useValidatedApiQuery";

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

interface PasskeyRegistration {
    addAllowed: boolean;
    addPasskey: () => Promise<void>;
    handleError: (failure: PasskeyError) => void;
    isAdding: boolean;
}

const usePasskeyRegistration = (editableUntil: string): PasskeyRegistration => {
    const withinWindow = useFreshSignIn(editableUntil);
    const [sessionStale, setSessionStale] = useState(false);
    const addPasskeyMutation = useAddPasskey();
    const { t: translate } = useTranslation();

    const addAllowed = withinWindow && !sessionStale;

    const handleError = (failure: PasskeyError): void => {
        if (failure.code === "passkey.reauthenticate") {
            setSessionStale(true);
        }

        notifyError(authErrorMessage(failure, "passkey.saveFailed"));
    };

    const addPasskey = async (): Promise<void> => {
        try {
            const result = await addPasskeyMutation.mutateAsync();

            if (result.error) {
                handleError(toPasskeyError(result.error));
            } else {
                notifySuccess(translate("passkey.added"));
            }
        } catch {
            notifyError(translate("errors.passkey.saveFailed"));
        }
    };

    return {
        addAllowed,
        addPasskey,
        handleError,
        isAdding: addPasskeyMutation.isPending
    };
};

export { useDeletePasskey, usePasskeyRegistration, usePasskeys, useRenamePasskey };
