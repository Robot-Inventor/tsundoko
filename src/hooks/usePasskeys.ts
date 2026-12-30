import { type AsyncMutation, authClient, notifyError, notifySuccess } from "../lib/client";
import { type PasskeyError, type PasskeySummary, toPasskeyError } from "../lib/passkey";
import { apiErrorCode, authErrorMessage } from "../lib/i18n";
import { deletePasskeyRequest, passkeysQuery } from "../lib/queries";
import { queryKeys } from "../lib/query";
import { useFreshSignIn } from "./useSessions";
import { useInvalidatingMutation } from "./useAccount";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";

type DeleteResult = { code: string; ok: false } | { ok: true };

const useAddPasskey = (): AsyncMutation<{ error: unknown }, void> =>
    useInvalidatingMutation(queryKeys.passkeys, () => authClient.passkey.addPasskey());

const useRenamePasskey = (): AsyncMutation<{ error: unknown }, { id: string; name: string }> =>
    useInvalidatingMutation(queryKeys.passkeys, (input: { id: string; name: string }) =>
        authClient.passkey.updatePasskey(input)
    );

const useDeletePasskey = (): AsyncMutation<DeleteResult, string> =>
    useInvalidatingMutation(queryKeys.passkeys, async (id: string): Promise<DeleteResult> => {
        try {
            const response = await deletePasskeyRequest(id);

            if (response.ok) return { ok: true };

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
    });

const usePasskeys = (): { error: string | null; passkeys: PasskeySummary[] | null } => {
    const { data, isError } = useQuery(passkeysQuery);
    const { t: translate } = useTranslation();

    return {
        error: isError ? translate("errors.passkey.loadFailed") : null,
        passkeys: data ?? null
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
        addAllowed: withinWindow && !sessionStale,
        addPasskey,
        handleError,
        isAdding: addPasskeyMutation.isPending
    };
};

export { useRenamePasskey, useDeletePasskey, usePasskeys, usePasskeyRegistration };
