import { parseBookmarkUrl } from "./bookmark";
import { type } from "arktype";

const sharedContent = type({
    "text?": "string",
    "title?": "string",
    "url?": "string"
});

const shareContentFields = ["text", "title", "url"] as const satisfies ReadonlyArray<keyof SharedContent>;

const sharePath = "/share";

const shareLaunchMetaName = "tsundoko-share-launch";
const trustedShareLaunchContent = "trusted";
const shareLaunchOrigin = "https://tsundoko.invalid";

const isSharePath = (path: string): boolean => {
    try {
        return decodeURIComponent(path).replace(/\/+$/u, "").toLowerCase() === sharePath;
    } catch {
        return false;
    }
};

const isTrustedShareLaunch = (path: string, site: string | undefined): boolean => site === "none" && isSharePath(path);

const requiresShareConfirmation = (search: { confirm?: string }, trustedLaunch: boolean): boolean =>
    search.confirm === "1" || !trustedLaunch;

const takeTrustedShareLaunch = (): boolean => {
    const meta = document.querySelector(`meta[name="${shareLaunchMetaName}"][content="${trustedShareLaunchContent}"]`);

    if (!meta) {
        return false;
    }

    meta.remove();

    return true;
};

const ensureShareConfirmation = (href: string): string => {
    const url = new URL(href, shareLaunchOrigin);
    const carriesShareContent = shareContentFields.some((field) => url.searchParams.has(field));
    const notConfirmableShare = url.origin !== shareLaunchOrigin || !isSharePath(url.pathname);
    const alreadyMarked = url.searchParams.get("confirm") === "1";
    const leaveUnchanged = notConfirmableShare || alreadyMarked || !carriesShareContent;

    if (leaveUnchanged) {
        return href;
    }

    url.searchParams.set("confirm", "1");

    return `${url.pathname}${url.search}${url.hash}`;
};

const pickSharedContent = (source: Record<string, unknown>): SharedContent => {
    const content: SharedContent = {};

    for (const key of shareContentFields) {
        const value = source[key];

        if (typeof value === "string") {
            content[key] = value;
        }
    }

    return content;
};

type SharedContent = typeof sharedContent.infer;

interface ShareRequest {
    requiresConfirmation: boolean;
    urls: string[];
}

const isInternalShare = (state: unknown): boolean =>
    typeof state === "object" && state !== null && "internalShare" in state && state["internalShare"] === true;

const urlInText = /https?:\/\/[^\s<>"'`]+/giu;

const authorityPattern = /^(?<head>https?:\/\/[^/?#]*)(?<tail>.*)$/iu;
const asciiAuthority = (candidate: string): string => {
    const parts = authorityPattern.exec(candidate);

    if (!parts?.groups) {
        return candidate;
    }

    const head = parts.groups["head"] ?? "";
    const tail = parts.groups["tail"] ?? "";
    const [asciiHead = ""] = head.split(/[^\x20-\x7E]/u);

    return asciiHead.replace(/^https?:\/\//iu, "").includes(".") ? `${asciiHead}${tail}` : candidate;
};

const trailingPunctuation = /[.,;:!?、。'"”’）】》」』]+$/u;

const trimUnbalancedParenthesis = (candidate: string): string =>
    candidate.endsWith(")") && !candidate.includes("(") ? candidate.replace(/\)$/u, "") : candidate;

const urlsIn = (value: string | undefined): URL[] => {
    if (!value) {
        return [];
    }

    return Array.from(value.matchAll(urlInText), (match) =>
        parseBookmarkUrl(trimUnbalancedParenthesis(asciiAuthority(match[0]).replace(trailingPunctuation, "")))
    ).filter((url) => url !== null);
};

const extractSharedUrls = ({ text, title, url }: SharedContent): URL[] => {
    for (const value of [url, text, title]) {
        const urls = urlsIn(value);

        if (urls.length) {
            return [...new Map(urls.map((candidate) => [candidate.href, candidate])).values()];
        }
    }

    return [];
};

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

const urlDragTypes = ["text/uri-list", "text/plain"] as const;

const isUrlDrag = (types: readonly string[]): boolean => urlDragTypes.some((candidate) => types.includes(candidate));

interface DropData {
    text: string;
    uriList: string;
}

const urlsFromDrop = ({ text, uriList }: DropData): URL[] => extractSharedUrls({ text, url: uriList });

const urlsFromPaste = (text: string): URL[] => extractSharedUrls({ text });

const appPaths = ["/", "/archive", "/settings", "/share"] as const;
const tagPath = /^\/tags\/[^/?#]+$/u;

const isRelativePath = (value: unknown): value is string =>
    typeof value === "string" && value.startsWith("/") && !value.startsWith("//");

const isLoginRedirect = (value: unknown): value is string => {
    if (!isRelativePath(value)) {
        return false;
    }

    const url = new URL(value, shareLaunchOrigin);

    return (
        url.origin === shareLaunchOrigin &&
        (appPaths.some((path) => path === url.pathname) || tagPath.test(url.pathname))
    );
};

const loginRedirectTarget = (value: unknown): string | null =>
    isLoginRedirect(value) ? ensureShareConfirmation(value) : null;

export {
    clearPendingShare,
    ensureShareConfirmation,
    extractSharedUrls,
    getShareVersion,
    hasPendingShare,
    invalidatePendingShares,
    isInternalShare,
    isSharePath,
    isTrustedShareLaunch,
    isUrlDrag,
    loginRedirectTarget,
    pickSharedContent,
    requiresShareConfirmation,
    savePendingShare,
    type SharedContent,
    shareLaunchMetaName,
    type ShareRequest,
    takePendingShare,
    takeTrustedShareLaunch,
    trustedShareLaunchContent,
    urlsFromDrop,
    urlsFromPaste
};
