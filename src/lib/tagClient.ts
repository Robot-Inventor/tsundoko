import type { Account, AccountApi } from "../accountApi";
import { type TokenPermissions, tokenPermissions } from "./tokenPermissions";
import type { TagApi } from "../tagApi";
import type { TagRuleCondition } from "./tags";
import { apiErrorCode } from "./i18n";
import { apiFetch } from "./apiFetch";
import { hc } from "hono/client";
import { httpStatus } from "./http";
import { idParam } from "./query";
import { type } from "arktype";

const tagClient = hc<TagApi>("/", { fetch: apiFetch });

const meClient = hc<AccountApi>("/", { fetch: apiFetch });

type TagMutationFailure = "invalid" | "mergeBlocked" | "notFound" | "rateLimit" | "save";

type TagMutationResult = { failure: TagMutationFailure } | { ok: true };

type TagRulesApplyResult = { failure: TagMutationFailure } | { ok: true; tagged: number };

const failureByStatus: Partial<Record<number, TagMutationFailure>> = {
    [httpStatus.badRequest]: "invalid",
    [httpStatus.conflict]: "mergeBlocked",
    [httpStatus.notFound]: "notFound",
    [httpStatus.tooManyRequests]: "rateLimit"
};

interface TagUpdateInput {
    color: string | null;
    id: string;
    name: string;
}

interface TagRulesUpdateInput {
    id: string;
    rules: TagRuleCondition[];
}

const tag = tagClient.api.tags[":id"];

const failureFor = (status: number): TagMutationFailure => failureByStatus[status] ?? "save";

const send = async (request: () => Promise<Response>): Promise<TagMutationResult> => {
    try {
        const response = await request();

        return response.ok
            ? {
                  ok: true
              }
            : {
                  failure: failureFor(response.status)
              };
    } catch {
        return {
            failure: "save"
        };
    }
};

const requestTagUpdate = ({ id, ...json }: TagUpdateInput): Promise<TagMutationResult> =>
    send(() => tag.$patch({ ...idParam(id), json }));

const requestTagDelete = (id: string): Promise<TagMutationResult> => send(() => tag.$delete(idParam(id)));

const fetchTagRules = async (id: string): Promise<TagRuleCondition[]> => {
    const response = await tag.rules.$get(idParam(id));

    if (!response.ok) throw new Error("Failed to load tag rules");

    return response.json();
};

const requestTagRulesUpdate = ({ id, ...json }: TagRulesUpdateInput): Promise<TagMutationResult> =>
    send(() => tag.rules.$put({ ...idParam(id), json }));

const requestTagRulesApply = async (id: string): Promise<TagRulesApplyResult> => {
    try {
        const response = await tag.rules.apply.$post(idParam(id));

        if (!response.ok) return { failure: failureFor(response.status) };

        return {
            ok: true,
            tagged: (await response.json()).tagged
        };
    } catch {
        return {
            failure: "save"
        };
    }
};

class TokenRequestError extends Error {
    public readonly code: string;

    public constructor(code: string) {
        super("Token request failed.");
        this.code = code;
    }
}

const apiToken = type({
    createdAt: "string",
    expiresAt: "string | null",
    id: "string",
    lastRequest: "string | null",
    name: "string | null",
    permissions: tokenPermissions,
    start: "string | null"
});

const apiTokenList = apiToken.array();

const createdApiToken = apiToken.and({ token: "string" });

type ApiToken = typeof apiToken.infer;

type CreatedApiToken = typeof createdApiToken.infer;

interface CreateTokenRequest {
    expiresInDays: number | null;
    name: string;
    permissions: TokenPermissions;
}

interface UpdateTokenRequest {
    name: string;
    permissions: TokenPermissions;
}

const request = async (input: string, init?: RequestInit): Promise<unknown> => {
    const response = await apiFetch(input, init);

    if (!response.ok) throw new TokenRequestError(apiErrorCode(await response.json().catch(() => null)));

    return response.status === httpStatus.noContent ? null : response.json();
};

const parseOrThrow = <TParsed>(parsed: TParsed | type.errors, message: string): TParsed => {
    if (parsed instanceof type.errors) throw new Error(message);

    return parsed;
};

const listTokens = async (): Promise<ApiToken[]> =>
    parseOrThrow(apiTokenList(await request("/api/tokens")), "Invalid token list.");

const createToken = async ({ expiresInDays, name, permissions }: CreateTokenRequest): Promise<CreatedApiToken> =>
    parseOrThrow(
        createdApiToken(
            await request("/api/tokens", {
                body: JSON.stringify({ expiresInDays, name, permissions }),
                headers: {
                    "content-type": "application/json"
                },
                method: "POST"
            })
        ),
        "Invalid token response."
    );

const updateToken = async (id: string, { name, permissions }: UpdateTokenRequest): Promise<ApiToken> =>
    parseOrThrow(
        apiToken(
            await request(`/api/tokens/${encodeURIComponent(id)}`, {
                body: JSON.stringify({ name, permissions }),
                headers: {
                    "content-type": "application/json"
                },
                method: "PATCH"
            })
        ),
        "Invalid token response."
    );

const deleteToken = async (id: string): Promise<void> => {
    await request(`/api/tokens/${encodeURIComponent(id)}`, { method: "DELETE" });
};

export {
    type Account,
    type ApiToken,
    type CreatedApiToken,
    createToken,
    type CreateTokenRequest,
    deleteToken,
    fetchTagRules,
    listTokens,
    meClient,
    requestTagDelete,
    requestTagRulesApply,
    requestTagRulesUpdate,
    requestTagUpdate,
    tagClient,
    type TagMutationFailure,
    type TagMutationResult,
    type TagRulesApplyResult,
    type TagRulesUpdateInput,
    type TagUpdateInput,
    TokenRequestError,
    type UpdateTokenRequest,
    updateToken
};
