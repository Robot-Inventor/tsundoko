import { getAuthenticatorName } from "@better-auth/passkey";

const fallbackPasskeyName = "Passkey";

const secondsPerMinute = 60;
const millisecondsPerSecond = 1000;
const passkeyEditingMinutes = 15;

const passkeyEditingSeconds = passkeyEditingMinutes * secondsPerMinute;

const getPasskeyEditingDeadline = (sessionStartedAt: Date): Date =>
    new Date(sessionStartedAt.getTime() + passkeyEditingSeconds * millisecondsPerSecond);

const isPasskeyEditingAllowed = (deadline: Date, now: Date = new Date()): boolean => now.getTime() < deadline.getTime();

const resolvePasskeyName = (name: string | null, aaguid: string | null): string => {
    const saved = name?.trim();

    if (saved) {
        return saved;
    }

    return getAuthenticatorName(aaguid) ?? fallbackPasskeyName;
};

export { getPasskeyEditingDeadline, isPasskeyEditingAllowed, resolvePasskeyName };
