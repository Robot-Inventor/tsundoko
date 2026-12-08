import { type PasskeyError, toPasskeyError } from "../lib/passkey";
import { notifyError, notifySuccess } from "../lib/appToast";
import { authErrorMessage } from "../lib/errorMessage";
import { useAddPasskey } from "./usePasskeyMutations";
import { usePasskeyEditingAllowed } from "./usePasskeyEditing";
import { useState } from "react";
import { useTranslation } from "react-i18next";

interface PasskeyRegistration {
    addAllowed: boolean;
    addPasskey: () => Promise<void>;
    handleError: (failure: PasskeyError) => void;
    isAdding: boolean;
}

const usePasskeyRegistration = (editableUntil: string): PasskeyRegistration => {
    const withinWindow = usePasskeyEditingAllowed(editableUntil);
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

export { usePasskeyRegistration };
