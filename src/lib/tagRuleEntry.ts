import { type TagRuleCondition, isOperatorAllowed, operatorsByField } from "./tags";

const firstIndex = 0;

interface TagRuleEntry {
    condition: TagRuleCondition;
    id: string;
}

const toRuleEntry = (condition: TagRuleCondition): TagRuleEntry => ({
    condition: { ...condition },
    id: crypto.randomUUID()
});

const patchCondition = (rule: TagRuleCondition, patch: Partial<TagRuleCondition>): TagRuleCondition => {
    const next = { ...rule, ...patch } as const;

    // フィールドを切り替えたとき、そのフィールドで使えない演算子は先頭の演算子に戻す。
    return {
        ...next,
        operator: isOperatorAllowed(next.field, next.operator)
            ? next.operator
            : operatorsByField[next.field][firstIndex]
    };
};

const updateRule = (rules: TagRuleEntry[], index: number, patch: Partial<TagRuleCondition>): TagRuleEntry[] =>
    rules.map((item, i) =>
        i === index
            ? {
                  ...item,
                  condition: patchCondition(item.condition, patch)
              }
            : item
    );

const removeRule = (rules: TagRuleEntry[], index: number): TagRuleEntry[] => rules.filter((_item, i) => i !== index);

const trimRules = (rules: TagRuleEntry[]): TagRuleEntry[] =>
    rules
        .map((entry) => ({
            ...entry,
            condition: {
                ...entry.condition,
                value: entry.condition.value.trim()
            }
        }))
        .filter((entry) => entry.condition.value);

export { type TagRuleEntry, removeRule, toRuleEntry, trimRules, updateRule };
