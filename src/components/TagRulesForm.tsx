import { PlusIcon, SparklesIcon } from "lucide-react";
import { type TagRuleCondition, isOperatorAllowed, maxTagRulesPerTag, operatorsByField } from "../lib/tagRuleMatcher";
import { Button } from "./ui/button";
import { DialogFooter } from "./ui/dialog";
import type { ReactNode } from "react";
import { TagRuleRow } from "./TagRuleRow";
import { useTranslation } from "react-i18next";

const emptyRule: TagRuleCondition = {
    field: "url",
    logic: "and",
    operator: "contains",
    value: ""
};

interface TagRulesFormProps {
    appliedCount: number | null;
    busy: boolean;
    commit: (withApply: boolean) => Promise<void>;
    current: TagRuleCondition[];
    error: string;
    onClose: () => void;
    resetFeedback: () => void;
    setRules: (rules: TagRuleCondition[]) => void;
}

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
                if (i !== ruleIndex) return rule;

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

const TagRulesForm = ({
    appliedCount,
    busy,
    commit,
    current,
    error,
    onClose,
    resetFeedback,
    setRules
}: TagRulesFormProps): ReactNode => {
    const { t: translate } = useTranslation();

    return (
        <form
            autoComplete="off"
            className="space-y-4"
            noValidate
            onSubmit={(event) => {
                event.preventDefault();
                void commit(false);
            }}
        >
            <TagRulesList busy={busy} current={current} resetFeedback={resetFeedback} setRules={setRules} />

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
    );
};

export { TagRulesForm };
