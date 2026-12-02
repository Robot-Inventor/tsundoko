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
    // ホスト名だけがドメインの一致判定を持つ。URLは文字列としての部分一致のみ。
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
        // 一致はホスト名の完全一致。サブドメイン(www.example.com など)は含めない。
        const hostname = hostnameOf(input.url);

        return (
            condition.operator === "matches" && hostname !== null && hostname === domainFromRuleValue(condition.value)
        );
    }

    // URL条件の「含む」はURL文字列そのもの、タイトルと本文はそれぞれのテキストを判定する。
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

    // AND優先: 「または」で区切られたAND連結グループのいずれかが一致すればルールに一致する。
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
