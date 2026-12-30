import { parseBookmarkUrl } from "./bookmark";
import { type } from "arktype";

const sharedContent = type({
    "text?": "string",
    "title?": "string",
    "url?": "string"
});

type SharedContent = typeof sharedContent.infer;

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

const requiresShareConfirmation = (search: { confirm?: string | undefined }, trustedLaunch: boolean): boolean =>
    search.confirm === "1" || !trustedLaunch;

let trustedShareLaunchConsumed = false;

const takeTrustedShareLaunch = (): boolean => {
    if (trustedShareLaunchConsumed) return false;

    const meta = document.querySelector(`meta[name="${shareLaunchMetaName}"][content="${trustedShareLaunchContent}"]`);

    if (!meta) return false;

    trustedShareLaunchConsumed = true;

    return true;
};

const ensureShareConfirmation = (href: string): string => {
    const url = new URL(href, shareLaunchOrigin);
    const carriesShareContent = shareContentFields.some((field) => url.searchParams.has(field));
    const notConfirmableShare = url.origin !== shareLaunchOrigin || !isSharePath(url.pathname);
    const alreadyMarked = url.searchParams.get("confirm") === "1";
    const leaveUnchanged = notConfirmableShare || alreadyMarked || !carriesShareContent;

    if (leaveUnchanged) return href;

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

interface ShareRequest {
    requiresConfirmation: boolean;
    urls: string[];
}

const isInternalShare = (state: unknown): boolean =>
    typeof state === "object" && state !== null && "internalShare" in state && state["internalShare"] === true;

const urlInText = /https?:\/\/[^\s<>"'`]+/giu;

const authorityPattern = /^(?<head>https?:\/\/[^/?#]*)(?<tail>.*)$/iu;

const trailingPunctuation = /[.,;:!?、。'"”’）】》」』]+$/u;

const asciiAuthority = (candidate: string): string => {
    const { head = "", tail = "" } = authorityPattern.exec(candidate)?.groups ?? {};
    const [asciiHead = ""] = head.split(/[^\x20-\x7E]/u);

    return asciiHead.replace(/^https?:\/\//iu, "").includes(".") ? `${asciiHead}${tail}` : candidate;
};

const trimUnbalancedParenthesis = (candidate: string): string =>
    candidate.endsWith(")") && !candidate.includes("(") ? candidate.replace(/\)$/u, "") : candidate;

const urlsIn = (value: string | undefined): URL[] => {
    if (!value) return [];

    return Array.from(value.matchAll(urlInText), (match) =>
        parseBookmarkUrl(trimUnbalancedParenthesis(asciiAuthority(match[0]).replace(trailingPunctuation, "")))
    ).filter((url) => url !== null);
};

const extractSharedUrls = ({ text, title, url }: SharedContent): URL[] => {
    for (const value of [url, text, title]) {
        const urls = urlsIn(value);

        if (urls.length) return [...new Map(urls.map((candidate) => [candidate.href, candidate])).values()];
    }

    return [];
};

const pendingShareKey = "tsundoko:pending-share";
const signOutKey = "tsundoko:last-sign-out";
const lifetimeMs = 300_000;

const pendingShare = type("string.json.parse").to({
    content: sharedContent,
    expiresAt: "number",
    id: "string",
    signOutId: "string | null"
});

const getSignOutId = (): string | null => localStorage.getItem(signOutKey);

let shareId = crypto.randomUUID();

const getShareVersion = (): string => `${shareId}:${getSignOutId() ?? ""}`;

const savePendingShare = (content: SharedContent, version = getShareVersion()): { pendingShareId?: string } | null => {
    const signOutId = getSignOutId();
    if (version !== getShareVersion()) return null;

    if (!Object.keys(content).length) return {};

    const id = crypto.randomUUID();
    const expiresAt = Date.now() + lifetimeMs;
    sessionStorage.setItem(pendingShareKey, JSON.stringify({ content, expiresAt, id, signOutId }));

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
    localStorage.setItem(signOutKey, crypto.randomUUID());
};

const readPendingShare = (id: string | undefined): SharedContent | null => {
    const stored = sessionStorage.getItem(pendingShareKey);

    if (stored === null) return null;

    const parsed = pendingShare(stored);
    const invalid =
        parsed instanceof type.errors || parsed.expiresAt <= Date.now() || parsed.signOutId !== getSignOutId();

    if (invalid) {
        clearPendingShare();

        return null;
    }

    return parsed.id === id ? parsed.content : null;
};

const hasPendingShare = (id?: string): boolean => readPendingShare(id) !== null;

const takePendingShare = (id: string | undefined): ShareRequest | null => {
    const content = readPendingShare(id);
    if (!content) return null;

    clearPendingShare();

    return {
        requiresConfirmation: true,
        urls: extractSharedUrls(content).map((url) => url.href)
    };
};

const resolveShareRequest = ({
    deps,
    state
}: {
    deps: SharedContent & { confirm?: string | undefined; tags?: string | undefined };
    state: { internalShare?: boolean | undefined; pendingShareId?: string | undefined };
}): ShareRequest => {
    const trustedLaunch = takeTrustedShareLaunch();

    if (Object.keys(deps).length) {
        return {
            requiresConfirmation: isInternalShare(state) ? false : requiresShareConfirmation(deps, trustedLaunch),
            urls: extractSharedUrls(deps).map((url) => url.href)
        };
    }

    return (
        takePendingShare(state.pendingShareId) ?? {
            requiresConfirmation: false,
            urls: []
        }
    );
};

const urlDragTypes = ["text/uri-list", "text/plain"] as const;

const isUrlDrag = (types: readonly string[]): boolean => urlDragTypes.some((candidate) => types.includes(candidate));

const urlsFromDrop = ({ text, uriList }: { text: string; uriList: string }): URL[] =>
    extractSharedUrls({ text, url: uriList });

const urlsFromPaste = (text: string): URL[] => extractSharedUrls({ text });

const appPaths = ["/", "/archive", "/settings", "/share"] as const;

const tagPath = /^\/tags\/[^/?#]+$/u;

const isSignInRedirect = (value: unknown): value is string => {
    if (typeof value !== "string") return false;
    if (!value.startsWith("/") || value.startsWith("//")) return false;

    const url = new URL(value, shareLaunchOrigin);

    return (
        url.origin === shareLaunchOrigin &&
        (appPaths.some((path) => path === url.pathname) || tagPath.test(url.pathname))
    );
};

const signInRedirectTarget = (value: unknown): string | null =>
    isSignInRedirect(value) ? ensureShareConfirmation(value) : null;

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
    pickSharedContent,
    requiresShareConfirmation,
    resolveShareRequest,
    savePendingShare,
    type SharedContent,
    shareLaunchMetaName,
    type ShareRequest,
    signInRedirectTarget,
    takePendingShare,
    takeTrustedShareLaunch,
    trustedShareLaunchContent,
    urlsFromDrop,
    urlsFromPaste
};
