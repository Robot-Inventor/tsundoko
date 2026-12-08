import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { type ReactNode, useState } from "react";
import type { TagRuleCondition } from "../lib/tagRuleMatcher";
import { TagRulesForm } from "./TagRulesForm";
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

interface TagRuleSettingsDialogProps {
    onClose: () => void;
    tag: TagSummary;
}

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
                    <TagRulesForm
                        appliedCount={appliedCount}
                        busy={busy}
                        commit={commit}
                        current={current}
                        error={error}
                        onClose={onClose}
                        resetFeedback={resetFeedback}
                        setRules={setRules}
                    />
                ) : (
                    renderLoading()
                )}
            </DialogContent>
        </Dialog>
    );
};

export { TagRuleSettingsDialog };
