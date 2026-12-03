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

const operatorsByField = {
    content: ["contains", "notContains"],
    host: ["matches"],
    title: ["contains", "notContains"],
    url: ["contains", "notContains"]
} as const satisfies Record<TagRuleField, readonly TagRuleOperator[]>;

const isOperatorAllowed = (field: TagRuleField, operator: TagRuleOperator): boolean =>
    operatorsByField[field].some((candidate) => candidate === operator);

const hostnameOf = (url: string): string | null => {
    try {
        return new URL(url).hostname.toLowerCase();
    } catch {
        return null;
    }
};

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

    const textByField = {
        content: input.content,
        title: input.title,
        url: input.url
    } as const satisfies Record<Exclude<TagRuleField, "host">, string | null>;

    const contains = containsText(textByField[condition.field], condition.value);

    return condition.operator === "notContains" ? !contains : contains;
};

const evaluateTagRules = (conditions: readonly TagRuleCondition[], input: TagRuleInput): boolean => {
    if (!conditions.length) {
        return false;
    }

    let group: TagRuleCondition[] = [];
    const groups = [group];

    for (const condition of conditions) {
        if (condition.logic === "or" && group.length) {
            group = [];
            groups.push(group);
        }

        group.push(condition);
    }

    return groups.some((candidates) => candidates.every((condition) => matchesCondition(condition, input)));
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
