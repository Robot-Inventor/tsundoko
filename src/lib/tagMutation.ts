import type { TagRuleCondition } from "./tagRuleMatcher";
import { httpStatus } from "./httpStatus";
import { tagClient } from "./tagClient";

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

// 成功時はレスポンス、失敗時は失敗種別を返す。
const send = async (request: () => Promise<Response>): Promise<Response | TagMutationFailure> => {
    try {
        const response = await request();

        return response.ok ? response : (failureByStatus[response.status] ?? "save");
    } catch {
        return "save";
    }
};

const sent = async (request: () => Promise<Response>): Promise<TagMutationResult> => {
    const result = await send(request);

    if (typeof result === "string") {
        return {
            failure: result
        };
    }

    return {
        ok: true
    };
};

const requestTagUpdate = ({ color, id, name }: TagUpdateInput): Promise<TagMutationResult> =>
    sent(() =>
        tagClient.api.tags[":id"].$patch({
            json: {
                color,
                name
            },
            param: {
                id
            }
        })
    );

const requestTagDelete = (id: string): Promise<TagMutationResult> =>
    sent(() =>
        tagClient.api.tags[":id"].$delete({
            param: {
                id
            }
        })
    );

const fetchTagRules = async (id: string): Promise<TagRuleCondition[]> => {
    const response = await tagClient.api.tags[":id"].rules.$get({
        param: {
            id
        }
    });

    if (!response.ok) {
        throw new Error("Failed to load tag rules");
    }

    return response.json();
};

const requestTagRulesUpdate = ({ id, rules }: TagRulesUpdateInput): Promise<TagMutationResult> =>
    sent(() =>
        tagClient.api.tags[":id"].rules.$put({
            json: {
                rules
            },
            param: {
                id
            }
        })
    );

const requestTagRulesApply = async (id: string): Promise<TagRulesApplyResult> => {
    try {
        const response = await tagClient.api.tags[":id"].rules.apply.$post({
            param: {
                id
            }
        });

        if (!response.ok) {
            return {
                failure: failureByStatus[response.status] ?? "save"
            };
        }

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

export {
    type TagMutationFailure,
    type TagMutationResult,
    type TagRulesApplyResult,
    type TagRulesUpdateInput,
    type TagUpdateInput,
    fetchTagRules,
    requestTagDelete,
    requestTagRulesApply,
    requestTagRulesUpdate,
    requestTagUpdate
};
