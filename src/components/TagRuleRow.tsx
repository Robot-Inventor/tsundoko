import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import {
    type TagRuleCondition,
    maxTagRuleValueLength,
    operatorsByField,
    tagRuleFields,
    tagRuleLogics
} from "../lib/tagRuleMatcher";
import { Button } from "./ui/button";
import { Input } from "./ui/Input";
import type { ReactNode } from "react";
import { XIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

interface RuleSelectProps<T extends string> {
    ariaLabel: string;
    className: string;
    disabled: boolean;
    items: Array<{ label: string; value: T }>;
    onValueChange: (value: T) => void;
    value: T;
}

const RuleSelect = <T extends string>({
    ariaLabel,
    className,
    disabled,
    items,
    onValueChange,
    value
}: RuleSelectProps<T>): ReactNode => (
    <Select
        disabled={disabled}
        items={items}
        onValueChange={(next) => {
            const matched = items.find((item) => item.value === next);

            if (matched) {
                onValueChange(matched.value);
            }
        }}
        value={value}
    >
        <SelectTrigger aria-label={ariaLabel} className={className} size="sm">
            <SelectValue />
        </SelectTrigger>
        <SelectContent>
            {items.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                    {item.label}
                </SelectItem>
            ))}
        </SelectContent>
    </Select>
);

interface TagRuleRowProps {
    disabled: boolean;
    isFirst: boolean;
    onChange: (patch: Partial<TagRuleCondition>) => void;
    onRemove: () => void;
    rule: TagRuleCondition;
}

const TagRuleRow = ({ disabled, isFirst, onChange, onRemove, rule }: TagRuleRowProps): ReactNode => {
    const { t: translate } = useTranslation();
    const items = <T extends string>(
        values: readonly T[],
        label: (value: T) => string
    ): Array<{ label: string; value: T }> => values.map((value) => ({ label: label(value), value }));

    return (
        <div className="flex flex-wrap items-center gap-2">
            {isFirst ? null : (
                <RuleSelect
                    ariaLabel={translate("tag.ruleLogicLabel")}
                    className="w-24"
                    disabled={disabled}
                    items={items(tagRuleLogics, (logic) => translate(`tag.ruleLogic.${logic}`))}
                    onValueChange={(logic) => {
                        onChange({ logic });
                    }}
                    value={rule.logic}
                />
            )}
            <RuleSelect
                ariaLabel={translate("tag.ruleFieldLabel")}
                className="w-28"
                disabled={disabled}
                items={items(tagRuleFields, (field) => translate(`tag.ruleField.${field}`))}
                onValueChange={(field) => {
                    onChange({ field });
                }}
                value={rule.field}
            />
            <RuleSelect
                ariaLabel={translate("tag.ruleOperatorLabel")}
                className="w-28"
                disabled={disabled}
                items={items(operatorsByField[rule.field], (operator) => translate(`tag.ruleOperator.${operator}`))}
                onValueChange={(operator) => {
                    onChange({ operator });
                }}
                value={rule.operator}
            />
            <Input
                aria-label={translate("tag.ruleValueLabel")}
                className="min-w-40 flex-1"
                disabled={disabled}
                maxLength={maxTagRuleValueLength}
                onChange={(event) => {
                    onChange({ value: event.target.value });
                }}
                placeholder={translate(`tag.ruleValuePlaceholder.${rule.field}`)}
                value={rule.value}
            />
            <Button
                aria-label={translate("tag.ruleRemove")}
                className="text-muted-foreground"
                disabled={disabled}
                onClick={onRemove}
                size="icon-sm"
                type="button"
                variant="ghost"
            >
                <XIcon aria-hidden="true" />
            </Button>
        </div>
    );
};

export { TagRuleRow };
