import { parseBookmarkUrl } from "./bookmarkUrl";
import { type } from "arktype";

const sharedContent = type({
    "text?": "string",
    "title?": "string",
    "url?": "string"
});

const shareContentFields = ["text", "title", "url"] as const satisfies ReadonlyArray<keyof SharedContent>;

const sharePath = "/share";

const isSharePath = (path: string): boolean => path.replace(/\/+$/u, "").toLowerCase() === sharePath;

const needsShareConfirmation = (site: string | undefined, marked: boolean): boolean =>
    !marked && site !== "none" && site !== "same-origin" && site !== "same-site";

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

const isExternalReferrer = (referrer: string, origin: string): boolean =>
    Boolean(referrer) && new URL(referrer).origin !== origin;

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

export {
    extractSharedUrls,
    isExternalReferrer,
    isInternalShare,
    isSharePath,
    needsShareConfirmation,
    pickSharedContent,
    sharedContent,
    type SharedContent,
    type ShareRequest
};
