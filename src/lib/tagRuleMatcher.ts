const maxTagRuleValueLength = 1000;
const maxTagRulesPerTag = 20;

const tagRuleFields = ["url", "host", "title", "content"] as const;
const tagRuleLogics = ["and", "or"] as const;
const tagRuleOperators = ["contains", "matches", "notContains"] as const;

type TagRuleField = (typeof tagRuleFields)[number];
type TagRuleLogic = (typeof tagRuleLogics)[number];
type TagRuleOperator = (typeof tagRuleOperators)[number];

interface TagRuleCondition {
    field: TagRuleField;
    logic: TagRuleLogic;
    operator: TagRuleOperator;
    value: string;
}

interface TagRuleInput {
    content: string | null;
    title: string;
    url: string;
}

const textOperators = ["contains", "notContains"] as const;
const operatorsByField = {
    content: textOperators,
    host: ["matches"],
    title: textOperators,
    url: textOperators
} as const satisfies Record<TagRuleField, readonly TagRuleOperator[]>;

const isOperatorAllowed = (field: TagRuleField, operator: TagRuleOperator): boolean =>
    operatorsByField[field].some((candidate) => candidate === operator);

const hostnameOf = (url: string): string | null => URL.parse(url)?.hostname.toLowerCase() ?? null;

const domainFromRuleValue = (value: string): string | null =>
    hostnameOf(`https://${value.trim().replace(/^https?:\/\//iu, "")}`);

const containsText = (text: string | null, value: string): boolean =>
    (text ?? "").toLowerCase().includes(value.toLowerCase());

const matchesCondition = (condition: TagRuleCondition, input: TagRuleInput): boolean => {
    if (condition.field === "host") {
        const hostname = hostnameOf(input.url);

        return (
            condition.operator === "matches" && hostname !== null && hostname === domainFromRuleValue(condition.value)
        );
    }

    const contains = containsText(input[condition.field], condition.value);

    return condition.operator === "notContains" ? !contains : contains;
};

const evaluateTagRules = (conditions: readonly TagRuleCondition[], input: TagRuleInput): boolean => {
    let groupMatches = false;

    for (const [index, condition] of conditions.entries()) {
        if (!index || condition.logic === "or") {
            if (groupMatches) return true;

            groupMatches = true;
        }

        groupMatches &&= matchesCondition(condition, input);
    }

    return groupMatches;
};

export {
    type TagRuleCondition,
    type TagRuleField,
    type TagRuleInput,
    type TagRuleLogic,
    type TagRuleOperator,
    evaluateTagRules,
    isOperatorAllowed,
    maxTagRuleValueLength,
    maxTagRulesPerTag,
    operatorsByField,
    tagRuleFields,
    tagRuleLogics,
    tagRuleOperators
};
