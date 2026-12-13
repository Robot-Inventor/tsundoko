import { type ShareRequest, type SharedContent, extractSharedUrls, sharedContent } from "./shareTarget";
import { type } from "arktype";

const pendingShareKey = "tsundoko:pending-share";
const logoutKey = "tsundoko:last-logout";
const lifetimeMs = 300_000;

const pendingShare = type("string.json.parse").to({
    content: sharedContent,
    expiresAt: "number",
    id: "string",
    logoutId: "string | null"
});

const getLogoutId = (): string | null => localStorage.getItem(logoutKey);

let shareId = crypto.randomUUID();

const getShareVersion = (): string => `${shareId}:${getLogoutId() ?? ""}`;

const savePendingShare = (content: SharedContent, version = getShareVersion()): { pendingShareId?: string } | null => {
    const logoutId = getLogoutId();
    if (version !== getShareVersion()) {
        return null;
    }

    if (!Object.keys(content).length) {
        return {};
    }

    const id = crypto.randomUUID();
    const expiresAt = Date.now() + lifetimeMs;
    sessionStorage.setItem(pendingShareKey, JSON.stringify({ content, expiresAt, id, logoutId }));

    return {
        pendingShareId: id
    };
};

const clearPendingShare = (): void => {
    shareId = crypto.randomUUID();
    sessionStorage.removeItem(pendingShareKey);
};

const invalidatePendingShares = (): void => {
    clearPendingShare();
    localStorage.setItem(logoutKey, crypto.randomUUID());
};

const readPendingShare = (id: string | undefined): SharedContent | null => {
    const stored = sessionStorage.getItem(pendingShareKey);

    if (stored === null) {
        return null;
    }

    const parsed = pendingShare(stored);
    const invalid =
        parsed instanceof type.errors || parsed.expiresAt <= Date.now() || parsed.logoutId !== getLogoutId();

    if (invalid) {
        clearPendingShare();

        return null;
    }

    return parsed.id === id ? parsed.content : null;
};

const hasPendingShare = (id?: string): boolean => readPendingShare(id) !== null;

const takePendingShare = (id: string | undefined): ShareRequest | null => {
    const content = readPendingShare(id);
    if (!content) {
        return null;
    }

    clearPendingShare();

    return {
        requiresConfirmation: true,
        urls: extractSharedUrls(content).map((url) => url.href)
    };
};

export {
    clearPendingShare,
    getShareVersion,
    hasPendingShare,
    invalidatePendingShares,
    savePendingShare,
    takePendingShare
};
