import {
    type TagRuleCondition,
    isOperatorAllowed,
    maxTagRuleValueLength,
    maxTagRulesPerTag,
    tagRuleFields,
    tagRuleLogics,
    tagRuleOperators
} from "./lib/tagRuleMatcher";
import { isValidTagColor, normalizeTagNames } from "./lib/tags";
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

export { maxTagRulesRequestBytes, tagIdParam, tagRulesPayload, tagUpdatePayload };
