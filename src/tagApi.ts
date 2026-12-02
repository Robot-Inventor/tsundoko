import {
    type TagRuleCondition,
    isOperatorAllowed,
    maxTagRuleValueLength,
    maxTagRulesPerTag,
    tagRuleFields,
    tagRuleLogics,
    tagRuleOperators
} from "./lib/tagRuleMatcher";
import { TagRuleMergeError, deleteTag, listTags, updateTag } from "./db/tags";
import { applyTagRules, listTagRules, replaceTagRules } from "./db/tagRules";
import { isValidTagColor, normalizeTagNames } from "./lib/tags";
import { tagListRateLimit, tagWriteRateLimit } from "./lib/rateLimits";
import { Hono } from "hono";
import { apiError } from "./lib/apiError";
import { httpStatus } from "./lib/httpStatus";
import { type } from "arktype";
import { validator } from "hono/validator";

const tagId = type("string.uuid");

const tagUpdateRequest = type({
    color: "string | null",
    name: "string"
});

const tagRuleCondition = type({
    field: type.enumerated(...tagRuleFields),
    logic: type.enumerated(...tagRuleLogics),
    operator: type.enumerated(...tagRuleOperators),
    value: "string"
});

const tagRulesUpdateRequest = type({
    rules: tagRuleCondition.array().atMostLength(maxTagRulesPerTag)
});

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

    const rules: TagRuleCondition[] = [];

    for (const rule of parsed.rules) {
        const ruleValue = rule.value.trim();
        const invalidRule =
            !ruleValue || ruleValue.length > maxTagRuleValueLength || !isOperatorAllowed(rule.field, rule.operator);

        if (invalidRule) {
            return context.json(apiError("tagRule.invalid"), httpStatus.badRequest);
        }

        rules.push({
            field: rule.field,
            // 先頭条件の接続詞は意味を持たないため、常に「かつ」として扱う。
            logic: rules.length ? rule.logic : "and",
            operator: rule.operator,
            value: ruleValue
        });
    }

    return {
        rules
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
        context.header("Cache-Control", "no-store");

        try {
            return context.json(await listTags(context.get("userId")), httpStatus.ok);
        } catch {
            return context.json(apiError("tag.loadFailed"), httpStatus.internalServerError);
        }
    })
    .patch("/api/tags/:id", tagWriteRateLimit, tagIdParam, tagUpdatePayload, async (context) => {
        context.header("Cache-Control", "no-store");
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
    })
    .delete("/api/tags/:id", tagWriteRateLimit, tagIdParam, async (context) => {
        context.header("Cache-Control", "no-store");
        const { id } = context.req.valid("param");

        try {
            const deleted = await deleteTag(id, context.get("userId"));

            return deleted
                ? context.body(null, httpStatus.noContent)
                : context.json(apiError("tag.notFound"), httpStatus.notFound);
        } catch {
            return context.json(apiError("tag.saveFailed"), httpStatus.internalServerError);
        }
    })
    .get("/api/tags/:id/rules", tagListRateLimit, tagIdParam, async (context) => {
        context.header("Cache-Control", "no-store");
        const { id } = context.req.valid("param");

        try {
            const rules = await listTagRules(id, context.get("userId"));

            return rules
                ? context.json(rules, httpStatus.ok)
                : context.json(apiError("tag.notFound"), httpStatus.notFound);
        } catch {
            return context.json(apiError("tagRule.loadFailed"), httpStatus.internalServerError);
        }
    })
    .put("/api/tags/:id/rules", tagWriteRateLimit, tagIdParam, tagRulesPayload, async (context) => {
        context.header("Cache-Control", "no-store");
        const { id } = context.req.valid("param");
        const { rules } = context.req.valid("json");

        try {
            const replaced = await replaceTagRules(id, context.get("userId"), rules);

            return replaced
                ? context.body(null, httpStatus.noContent)
                : context.json(apiError("tag.notFound"), httpStatus.notFound);
        } catch {
            return context.json(apiError("tagRule.saveFailed"), httpStatus.internalServerError);
        }
    })
    .post("/api/tags/:id/rules/apply", tagWriteRateLimit, tagIdParam, async (context) => {
        context.header("Cache-Control", "no-store");
        const { id } = context.req.valid("param");

        try {
            const tagged = await applyTagRules(id, context.get("userId"));

            return tagged === null
                ? context.json(apiError("tag.notFound"), httpStatus.notFound)
                : context.json({ tagged }, httpStatus.ok);
        } catch {
            return context.json(apiError("tagRule.applyFailed"), httpStatus.internalServerError);
        }
    });

type TagApi = typeof tagApi;

export { type TagApi, tagApi };
