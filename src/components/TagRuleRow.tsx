import {
    type TagRuleCondition,
    maxTagRuleValueLength,
    operatorsByField,
    tagRuleFields,
    tagRuleLogics
} from "../lib/tagRuleMatcher";
import { Button } from "./ui/button";
import { Input } from "./ui/Input";
import { OptionSelect } from "./OptionSelect";
import type { ReactNode } from "react";
import { XIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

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
                <OptionSelect
                    ariaLabel={translate("tag.ruleLogicLabel")}
                    className="w-24"
                    disabled={disabled}
                    size="sm"
                    items={items(tagRuleLogics, (logic) => translate(`tag.ruleLogic.${logic}`))}
                    onValueChange={(logic) => {
                        onChange({ logic });
                    }}
                    value={rule.logic}
                />
            )}
            <OptionSelect
                ariaLabel={translate("tag.ruleFieldLabel")}
                className="w-28"
                disabled={disabled}
                size="sm"
                items={items(tagRuleFields, (field) => translate(`tag.ruleField.${field}`))}
                onValueChange={(field) => {
                    onChange({ field });
                }}
                value={rule.field}
            />
            <OptionSelect
                ariaLabel={translate("tag.ruleOperatorLabel")}
                className="w-28"
                disabled={disabled}
                size="sm"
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
