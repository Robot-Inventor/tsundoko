import { millisecondsPerSecond, secondsPerMinute } from "./http";
import { getAuthenticatorName } from "@better-auth/passkey";

interface PasskeySummary {
    createdAt: string | null;
    id: string;
    lastUsedAt: string | null;
    name: string;
}

interface PasskeyError {
    code: string;
    message: string;
}

const minimumPasskeysForDeletion = 2;

const toPasskeyError = (error: { code?: string | undefined; message?: string | undefined }): PasskeyError => ({
    code: error.code ?? "",
    message: error.message ?? ""
});

const fallbackPasskeyName = "Passkey";

const passkeyEditingMinutes = 15;

const passkeyEditingSeconds = passkeyEditingMinutes * secondsPerMinute;

const getPasskeyEditingDeadline = (sessionStartedAt: Date): Date =>
    new Date(sessionStartedAt.getTime() + passkeyEditingSeconds * millisecondsPerSecond);

const isPasskeyEditingAllowed = (deadline: Date, now: Date = new Date()): boolean => now.getTime() < deadline.getTime();

const isSessionFresh = (sessionStartedAt: Date): boolean =>
    isPasskeyEditingAllowed(getPasskeyEditingDeadline(sessionStartedAt));

const resolvePasskeyName = (name: string | null, aaguid: string | null): string => {
    const saved = name?.trim();

    if (saved) {
        return saved;
    }

    return getAuthenticatorName(aaguid) ?? fallbackPasskeyName;
};

export {
    getPasskeyEditingDeadline,
    isPasskeyEditingAllowed,
    isSessionFresh,
    minimumPasskeysForDeletion,
    type PasskeyError,
    type PasskeySummary,
    resolvePasskeyName,
    toPasskeyError
};
