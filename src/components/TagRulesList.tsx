import { type TagRuleCondition, isOperatorAllowed, operatorsByField } from "../lib/tagRuleMatcher";
import type { ReactNode } from "react";
import { TagRuleRow } from "./TagRuleRow";

const firstIndex = 0;

interface TagRulesListProps {
    busy: boolean;
    current: TagRuleCondition[];
    resetFeedback: () => void;
    setRules: (rules: TagRuleCondition[]) => void;
}

const TagRulesList = ({ busy, current, resetFeedback, setRules }: TagRulesListProps): ReactNode => {
    const updateRule = (ruleIndex: number, patch: Partial<TagRuleCondition>): void => {
        resetFeedback();
        setRules(
            current.map((rule, i) => {
                if (i !== ruleIndex) {
                    return rule;
                }

                const next = { ...rule, ...patch } as const;

                // フィールドを切り替えたとき、そのフィールドで使えない演算子は先頭の演算子に戻す。
                return {
                    ...next,
                    operator: isOperatorAllowed(next.field, next.operator)
                        ? next.operator
                        : operatorsByField[next.field][firstIndex]
                };
            })
        );
    };

    return current.length ? (
        <div className="py-3">
            <div className="-mx-1 max-h-[45dvh] space-y-8 overflow-y-auto scroll-p-1 px-1 py-1">
                {current.map((rule, index) => (
                    <TagRuleRow
                        disabled={busy}
                        isFirst={index === firstIndex}
                        key={index}
                        onChange={(patch) => {
                            updateRule(index, patch);
                        }}
                        onRemove={() => {
                            resetFeedback();
                            setRules(current.filter((_rule, i) => i !== index));
                        }}
                        rule={rule}
                    />
                ))}
            </div>
        </div>
    ) : null;
};

export { TagRulesList };
