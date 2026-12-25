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
const passkeyEditingMinutes = 15;

const passkeyEditingMs = passkeyEditingMinutes * secondsPerMinute * millisecondsPerSecond;

const toPasskeyError = (error: { code?: string | undefined; message?: string | undefined }): PasskeyError => ({
    code: error.code ?? "",
    message: error.message ?? ""
});

const getPasskeyEditingDeadline = (sessionStartedAt: Date): Date =>
    new Date(sessionStartedAt.getTime() + passkeyEditingMs);

const isPasskeyEditingAllowed = (deadline: Date, now: Date = new Date()): boolean => now.getTime() < deadline.getTime();

const isSessionFresh = (sessionStartedAt: Date): boolean =>
    isPasskeyEditingAllowed(getPasskeyEditingDeadline(sessionStartedAt));

const resolvePasskeyName = (name: string | null, aaguid: string | null): string => {
    const saved = name?.trim();

    if (saved) return saved;

    return getAuthenticatorName(aaguid) ?? "Passkey";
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
