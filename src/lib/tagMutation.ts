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

const tag = tagClient.api.tags[":id"];

const send = async (request: () => Promise<Response>): Promise<TagMutationResult> => {
    try {
        const response = await request();

        return response.ok
            ? {
                  ok: true
              }
            : {
                  failure: failureByStatus[response.status] ?? "save"
              };
    } catch {
        return {
            failure: "save"
        };
    }
};

const requestTagUpdate = ({ color, id, name }: TagUpdateInput): Promise<TagMutationResult> =>
    send(() =>
        tag.$patch({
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
    send(() =>
        tag.$delete({
            param: {
                id
            }
        })
    );

const fetchTagRules = async (id: string): Promise<TagRuleCondition[]> => {
    const response = await tag.rules.$get({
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
    send(() =>
        tag.rules.$put({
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
        const response = await tag.rules.apply.$post({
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
