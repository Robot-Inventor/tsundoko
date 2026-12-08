// oxlint-disable max-lines -- 条件行と設定ダイアログは同じ状態を共有するため、1ファイルにまとめる。

import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { PlusIcon, SparklesIcon, XIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import {
    type TagRuleCondition,
    isOperatorAllowed,
    maxTagRuleValueLength,
    maxTagRulesPerTag,
    operatorsByField,
    tagRuleFields,
    tagRuleLogics
} from "../lib/tagRuleMatcher";
import { Button } from "./ui/button";
import { Input } from "./ui/Input";
import type { TagSummary } from "../lib/tags";
import { useTagRules } from "../hooks/useTagRules";
import { useTranslation } from "react-i18next";

const failureKeys = {
    invalid: "errors.tagRule.invalid",
    mergeBlocked: "errors.tagRule.mergeBlocked",
    notFound: "errors.tag.notFound",
    rateLimit: "errors.rateLimit",
    save: "errors.tagRule.saveFailed"
} as const;

// 保存に成功した後の適用失敗は「保存できなかった」ではなく「適用できなかった」と伝える。
const applyFailureKeys = {
    ...failureKeys,
    save: "errors.tagRule.applyFailed"
} as const;

const firstIndex = 0;

const emptyRule: TagRuleCondition = {
    field: "url",
    logic: "and",
    operator: "contains",
    value: ""
};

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

interface TagRuleSettingsDialogProps {
    onClose: () => void;
    tag: TagSummary;
}

// oxlint-disable-next-line max-lines-per-function -- 条件行・保存・再適用が同じ状態を共有するため、1つのコンポーネントにまとめる。
const TagRuleSettingsDialog = ({ onClose, tag }: TagRuleSettingsDialogProps): ReactNode => {
    const { apply, rules: rulesQuery, save } = useTagRules(tag.id);
    // 未編集の間は取得済みのルールをそのまま表示し、編集したらこの状態で上書きする。
    const [rules, setRules] = useState<TagRuleCondition[] | null>(null);
    const [error, setError] = useState("");
    const [appliedCount, setAppliedCount] = useState<number | null>(null);
    const [pending, setPending] = useState<"apply" | "save" | null>(null);
    const { t: translate } = useTranslation();
    const busy = pending !== null;
    const current = rules ?? rulesQuery.data ?? [];
    const loaded = Boolean(rules ?? rulesQuery.data);

    const resetFeedback = (): void => {
        setAppliedCount(null);
        setError("");
    };

    const renderLoading = (): ReactNode => {
        if (rulesQuery.isError) {
            return (
                <p className="text-sm text-destructive" role="alert">
                    {translate("errors.tagRule.loadFailed")}
                </p>
            );
        }

        return <p className="text-sm text-muted-foreground">{translate("tag.ruleLoading")}</p>;
    };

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

    const commit = async (withApply: boolean): Promise<void> => {
        setPending(withApply ? "apply" : "save");
        setError("");

        // 空行は意味を持たないため保存対象から外す。
        const nextRules = current.map((rule) => ({ ...rule, value: rule.value.trim() })).filter((rule) => rule.value);
        const saved = await save.mutateAsync({ id: tag.id, rules: nextRules });

        if ("failure" in saved) {
            setError(translate(failureKeys[saved.failure]));
            setPending(null);

            return;
        }

        setRules(nextRules);

        if (!withApply) {
            setPending(null);
            onClose();

            return;
        }

        const result = await apply.mutateAsync(tag.id);

        setPending(null);

        if ("failure" in result) {
            setError(translate(applyFailureKeys[result.failure]));

            return;
        }

        setAppliedCount(result.tagged);
    };

    return (
        <Dialog
            onOpenChange={(open) => {
                // 保存中・適用中は結果を見せ切るため、閉じる操作を受け付けない。
                if (open || pending !== null) {
                    return;
                }

                onClose();
            }}
            open
        >
            <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto" showCloseButton={pending === null}>
                <DialogHeader>
                    <DialogTitle>{translate("tag.rulesTitle", { name: tag.name })}</DialogTitle>
                </DialogHeader>
                {loaded ? (
                    <form
                        autoComplete="off"
                        className="space-y-4"
                        noValidate
                        onSubmit={(event) => {
                            event.preventDefault();
                            void commit(false);
                        }}
                    >
                        {current.length ? (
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
                        ) : null}

                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                disabled={busy || current.length >= maxTagRulesPerTag}
                                onClick={() => {
                                    resetFeedback();
                                    setRules([...current, emptyRule]);
                                }}
                                size="sm"
                                type="button"
                                variant="outline"
                            >
                                <PlusIcon aria-hidden="true" />
                                {translate("tag.ruleAdd")}
                            </Button>
                            {current.length ? (
                                <Button
                                    disabled={busy}
                                    onClick={() => {
                                        void commit(true);
                                    }}
                                    size="sm"
                                    type="button"
                                    variant="outline"
                                >
                                    <SparklesIcon aria-hidden="true" />
                                    {translate("tag.ruleApply")}
                                </Button>
                            ) : null}
                        </div>

                        {error ? (
                            <p className="text-sm text-destructive" role="alert">
                                {error}
                            </p>
                        ) : null}
                        {appliedCount === null ? null : (
                            <p aria-live="polite" className="text-sm text-muted-foreground">
                                {translate("tag.ruleApplied", { count: appliedCount })}
                            </p>
                        )}

                        <DialogFooter>
                            <Button disabled={busy} onClick={onClose} type="button" variant="outline">
                                {translate("common.cancel")}
                            </Button>
                            <Button disabled={busy} type="submit">
                                {translate("common.save")}
                            </Button>
                        </DialogFooter>
                    </form>
                ) : (
                    renderLoading()
                )}
            </DialogContent>
        </Dialog>
    );
};

export { TagRuleSettingsDialog };
