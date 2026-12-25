import { PlusIcon, SparklesIcon } from "lucide-react";
import { type TagRuleCondition, maxTagRulesPerTag } from "../lib/tags";
import { type TagRuleEntry, removeRule, toRuleEntry, updateRule } from "../lib/tagRuleEntry";
import { Button } from "./ui/button";
import { DialogFooter } from "./ui/dialog";
import { FormError } from "./FormError";
import type { ReactNode } from "react";
import { TagRuleRow } from "./TagRuleRow";
import { useTranslation } from "react-i18next";

const emptyRule: TagRuleCondition = {
    field: "url",
    logic: "and",
    operator: "contains",
    value: ""
};

const firstIndex = 0;

interface TagRulesFormProps {
    appliedCount: number | null;
    busy: boolean;
    commit: (withApply: boolean) => Promise<void>;
    current: TagRuleEntry[];
    error: string;
    onClose: () => void;
    resetFeedback: () => void;
    setRules: (rules: TagRuleEntry[]) => void;
}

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
            {current.length ? (
                <div className="py-3">
                    <div className="-mx-1 max-h-[45dvh] space-y-8 overflow-y-auto scroll-p-1 px-1 py-1">
                        {current.map((entry, index) => (
                            <TagRuleRow
                                disabled={busy}
                                isFirst={index === firstIndex}
                                key={entry.id}
                                onChange={(patch) => {
                                    resetFeedback();
                                    setRules(updateRule(current, index, patch));
                                }}
                                onRemove={() => {
                                    resetFeedback();
                                    setRules(removeRule(current, index));
                                }}
                                rule={entry.condition}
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
                        setRules([...current, toRuleEntry(emptyRule)]);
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

            <FormError>{error}</FormError>
            {appliedCount !== null && (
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
