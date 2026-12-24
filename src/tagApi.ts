import { TagRuleMergeError, deleteTag, listTags, updateTag } from "./db/tags";
import { apiError, httpStatus, orThrow, requestBodyLimit } from "./lib/http";
import { applyTagRules, listTagRules, replaceTagRules } from "./db/tagRules";
import {
    isOperatorAllowed,
    isValidTagColor,
    maxTagRuleValueLength,
    maxTagRulesPerTag,
    normalizeTagNames,
    tagRuleFields,
    tagRuleLogics,
    tagRuleOperators
} from "./lib/tags";
import { tagListRateLimit, tagWriteRateLimit } from "./lib/serverNetwork";
import { Hono } from "hono";
import { type } from "arktype";
import { validator } from "hono/validator";

const tagId = type("string.uuid");

const tagUpdateRequest = type({
    color: "string | null",
    name: "string"
});

const minimumRuleValueLength = 1;

const tagRuleCondition = type({
    field: type.enumerated(...tagRuleFields),
    logic: type.enumerated(...tagRuleLogics),
    operator: type.enumerated(...tagRuleOperators),
    value: type("string.trim").to(
        type("string").atLeastLength(minimumRuleValueLength).atMostLength(maxTagRuleValueLength)
    )
}).narrow((rule) => isOperatorAllowed(rule.field, rule.operator));

const tagRulesUpdateRequest = type({
    rules: tagRuleCondition.array().atMostLength(maxTagRulesPerTag)
});

// 条件の値はJSONエスケープで1文字最大6バイトに膨らむため、既定の16KiBでは
// 20条件×1000文字の正当な入力を拒否する可能性がある。JSON構造分の余裕を加えて逆算する。
const maxEscapedCharacterBytes = 6;
const jsonStructureSlackBytes = 4096;
const maxTagRulesRequestBytes =
    maxTagRulesPerTag * maxTagRuleValueLength * maxEscapedCharacterBytes + jsonStructureSlackBytes;

const tagIdParam = validator("param", (value, context) => {
    const id = value["id"]?.trim() ?? "";

    return tagId(id) instanceof type.errors
        ? context.json(apiError("tag.notFound"), httpStatus.notFound)
        : {
              id
          };
});

const tagRulesPayload = validator("json", (value, context) => {
    const parsed = tagRulesUpdateRequest(value);

    if (parsed instanceof type.errors) {
        return context.json(apiError("tagRule.invalid"), httpStatus.badRequest);
    }

    return {
        // 先頭条件の接続詞は意味を持たないため、常に「かつ」として扱う。
        rules: parsed.rules.map((rule, index) =>
            index
                ? rule
                : {
                      ...rule,
                      logic: "and" as const
                  }
        )
    };
});

const tagUpdatePayload = validator("json", (value, context) => {
    const parsed = tagUpdateRequest(value);

    if (parsed instanceof type.errors) {
        return context.json(apiError("tag.invalid"), httpStatus.badRequest);
    }

    const [name] = normalizeTagNames([parsed.name]) ?? [];
    const color = parsed.color?.toLowerCase() ?? null;

    if (!name) {
        return context.json(apiError("tag.invalidName"), httpStatus.badRequest);
    }

    if (!isValidTagColor(color)) {
        return context.json(apiError("tag.invalidColor"), httpStatus.badRequest);
    }

    return {
        color,
        name
    };
});

const tagApi = new Hono<{ Variables: { userId: string } }>()
    .get("/api/tags", tagListRateLimit, async (context) => {
        try {
            return context.json(await listTags(context.get("userId")), httpStatus.ok);
        } catch {
            return context.json(apiError("tag.loadFailed"), httpStatus.internalServerError);
        }
    })
    .patch(
        "/api/tags/:id",
        tagWriteRateLimit,
        requestBodyLimit("tag.tooLong"),
        tagIdParam,
        tagUpdatePayload,
        async (context) => {
            const { id } = context.req.valid("param");
            const { color, name } = context.req.valid("json");

            try {
                const updated = await updateTag({ color, id, name, userId: context.get("userId") });

                return updated
                    ? context.body(null, httpStatus.noContent)
                    : context.json(apiError("tag.notFound"), httpStatus.notFound);
            } catch (error) {
                if (error instanceof TagRuleMergeError) {
                    return context.json(apiError("tagRule.mergeBlocked"), httpStatus.conflict);
                }

                return context.json(apiError("tag.saveFailed"), httpStatus.internalServerError);
            }
        }
    )
    .delete("/api/tags/:id", tagWriteRateLimit, tagIdParam, async (context) => {
        const { id } = context.req.valid("param");
        const deleted = await orThrow("tag.saveFailed", () => deleteTag(id, context.get("userId")));

        return deleted
            ? context.body(null, httpStatus.noContent)
            : context.json(apiError("tag.notFound"), httpStatus.notFound);
    })
    .get("/api/tags/:id/rules", tagListRateLimit, tagIdParam, async (context) => {
        const { id } = context.req.valid("param");
        const rules = await orThrow("tagRule.loadFailed", () => listTagRules(id, context.get("userId")));

        return rules ? context.json(rules, httpStatus.ok) : context.json(apiError("tag.notFound"), httpStatus.notFound);
    })
    .put(
        "/api/tags/:id/rules",
        tagWriteRateLimit,
        requestBodyLimit("tagRule.tooLong", maxTagRulesRequestBytes),
        tagIdParam,
        tagRulesPayload,
        async (context) => {
            const { id } = context.req.valid("param");
            const { rules } = context.req.valid("json");
            const replaced = await orThrow("tagRule.saveFailed", () =>
                replaceTagRules(id, context.get("userId"), rules)
            );

            return replaced
                ? context.body(null, httpStatus.noContent)
                : context.json(apiError("tag.notFound"), httpStatus.notFound);
        }
    )
    .post("/api/tags/:id/rules/apply", tagWriteRateLimit, tagIdParam, async (context) => {
        const { id } = context.req.valid("param");
        const tagged = await orThrow("tagRule.applyFailed", () => applyTagRules(id, context.get("userId")));

        return tagged === null
            ? context.json(apiError("tag.notFound"), httpStatus.notFound)
            : context.json({ tagged }, httpStatus.ok);
    });

type TagApi = typeof tagApi;

export { type TagApi, tagApi };
