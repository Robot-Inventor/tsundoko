import { trackingParamRules } from "./trackingParamRules";
import { xPostHostnames } from "./bookmark";

type ParamMatcher = (key: string, pair: string) => boolean;

interface RuleTarget {
    readonly host: string;
    readonly pathPrefix: string;
}

interface TrackingParamRule {
    readonly exception: boolean;
    readonly exceptHosts: readonly string[];
    readonly hosts: readonly string[];
    readonly matcher: ParamMatcher;
    readonly pathPrefix: string;
}

const splitOptions = (options: string): string[] => {
    const escapedComma = "\u0001";
    const protectedOptions = options.replace(/\/(?:\\.|[^/])*\//gu, (pattern) => pattern.replaceAll(",", escapedComma));

    return protectedOptions.split(",").map((option) => option.replaceAll(escapedComma, ","));
};

const parseMatcher = (option: string): ParamMatcher | null => {
    if (option === "removeparam") {
        return (): boolean => true;
    }

    const value = option.slice("removeparam=".length);

    if (!value.startsWith("/")) {
        return (key): boolean => key === value;
    }

    const pattern = /^\/(?<source>.*)\/(?<flags>[a-z]*)$/u.exec(value);
    const source = pattern?.groups?.["source"];
    const flags = pattern?.groups?.["flags"];

    if (typeof source !== "string" || typeof flags !== "string") {
        return null;
    }

    const regex = new RegExp(source, flags);

    return (_key, pair): boolean => regex.test(pair);
};

const parseTarget = (target: string): RuleTarget | null => {
    if (target === "") {
        return {
            host: "",
            pathPrefix: ""
        };
    }

    const match = /^\|\|(?<host>[^/?&#^]+)(?<path>\/[^?&#^]*)?(?:\^)?$/u.exec(target);
    const host = match?.groups?.["host"];
    const path = match?.groups?.["path"];

    if (typeof host !== "string") {
        return null;
    }

    return {
        host: host.endsWith(".") ? `${host}*` : host,
        pathPrefix: typeof path === "string" ? path : ""
    };
};

const parseDomains = (options: readonly string[]): { exceptHosts: readonly string[]; hosts: string[] } => {
    const domainOption = options.find((option) => option.startsWith("domain="));
    const domainParts = domainOption?.slice("domain=".length).split("|") ?? [];
    const hosts = domainParts.filter((part) => !part.startsWith("~"));
    const exceptHosts = domainParts.filter((part) => part.startsWith("~")).map((part) => part.replace(/^~/u, ""));

    return {
        exceptHosts,
        hosts
    };
};

const parseRule = (line: string): TrackingParamRule | null => {
    const exception = line.startsWith("@@");
    const body = line.replace(/^@@/u, "");
    const parts = /^(?<target>[^$]*)\$(?<options>.*)$/u.exec(body);
    const target = parts?.groups?.["target"];
    const rawOptions = parts?.groups?.["options"];

    if (typeof target !== "string" || typeof rawOptions !== "string") {
        return null;
    }

    const targetRule = parseTarget(target);
    const options = splitOptions(rawOptions);
    const paramOption = options.find((option) => option === "removeparam" || option.startsWith("removeparam="));
    const matcher = paramOption ? parseMatcher(paramOption) : null;

    if (matcher === null || targetRule === null) {
        return null;
    }

    const { exceptHosts, hosts } = parseDomains(options);

    if (targetRule.host !== "") {
        hosts.unshift(targetRule.host);
    }

    return {
        exceptHosts,
        exception,
        hosts,
        matcher,
        pathPrefix: targetRule.pathPrefix
    };
};

const matchesHost = (hostname: string, pattern: string): boolean => {
    const normalized = pattern.toLowerCase().replace(/^\./u, "");

    if (!normalized.includes("*")) {
        return hostname === normalized || hostname.endsWith(`.${normalized}`);
    }

    const source = normalized
        .split("*")
        .map((part) => RegExp.escape(part))
        .join(".*");

    return new RegExp(`^(?:[^.]+\\.)*${source}$`, "u").test(hostname);
};

const appliesTo = (rule: TrackingParamRule, url: URL): boolean => {
    if (rule.exceptHosts.some((pattern) => matchesHost(url.hostname, pattern))) {
        return false;
    }

    if (rule.pathPrefix && !url.pathname.startsWith(rule.pathPrefix)) {
        return false;
    }

    return !rule.hosts.length || rule.hosts.some((pattern) => matchesHost(url.hostname, pattern));
};

const rules = trackingParamRules.map(parseRule).filter((rule) => rule !== null);

const removeTrackingParams = (url: URL): void => {
    if (!url.search) {
        return;
    }

    const applicable = rules.filter((rule) => appliesTo(rule, url));
    const remaining = [...url.searchParams].filter(([key, value]) => {
        const pair = `${key}=${value}`;
        let remove = false;

        for (const rule of applicable) {
            if (rule.matcher(key, pair)) {
                if (rule.exception) return true;

                remove = true;
            }
        }

        return !remove;
    });

    if (remaining.length !== url.searchParams.size) {
        url.search = new URLSearchParams(remaining).toString();
    }
};

const xHostnames = new Set([...xPostHostnames, "www.x.com", "www.twitter.com"]);

const amazonStorefronts = [
    "amazon.com",
    "amazon.de",
    "amazon.in",
    "amazon.co.jp",
    "amazon.co.uk",
    "amazon.ca",
    "amazon.com.br",
    "amazon.com.mx",
    "amazon.it",
    "amazon.fr",
    "amazon.es",
    "amazon.com.au"
] as const;

const amazonHostnames = new Set(amazonStorefronts.flatMap((host) => [host, `www.${host}`]));

const amazonProductPath = /\/(?:dp|gp\/product)\/(?<asin>[^/?#]+)/u;

const normalizeBookmarkUrl = (url: URL): string => {
    const normalized = new URL(url);
    normalized.hash = "";

    if (xHostnames.has(normalized.hostname)) {
        normalized.hostname = "x.com";
        normalized.protocol = "https:";
        normalized.searchParams.delete("a");
        normalized.searchParams.delete("s");
    }

    if (amazonHostnames.has(normalized.hostname)) {
        const asin = amazonProductPath.exec(normalized.pathname)?.groups?.["asin"];

        if (asin) {
            return `https://${normalized.hostname}/dp/${asin}`;
        }
    }

    removeTrackingParams(normalized);

    return normalized.href;
};

export { normalizeBookmarkUrl, removeTrackingParams };
