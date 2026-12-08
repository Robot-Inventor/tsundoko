import { PlusIcon, SparklesIcon } from "lucide-react";
import { type TagRuleCondition, maxTagRulesPerTag } from "../lib/tagRuleMatcher";
import { Button } from "./ui/button";
import { DialogFooter } from "./ui/dialog";
import type { ReactNode } from "react";
import { TagRulesList } from "./TagRulesList";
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
