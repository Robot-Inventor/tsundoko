import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { type ReactNode, useMemo, useState } from "react";
import { type TagRuleEntry, toRuleEntry, trimRules } from "../lib/tagRuleEntry";
import { FormError } from "./FormError";
import { TagRulesForm } from "./TagRulesForm";
import type { TagSummary } from "../lib/tags";
import { useTagRules } from "../hooks/useTagEditorActions";
import { useTranslation } from "react-i18next";

const failureKeys = {
    invalid: "errors.tagRule.invalid",
    mergeBlocked: "errors.tagRule.mergeBlocked",
    notFound: "errors.tag.notFound",
    rateLimit: "errors.rateLimit",
    save: "errors.tagRule.saveFailed"
} as const;

const TagRuleSettingsDialog = ({ onClose, tag }: { onClose: () => void; tag: TagSummary }): ReactNode => {
    const { apply, rules: rulesQuery, save } = useTagRules(tag.id);
    const [rules, setRules] = useState<TagRuleEntry[] | null>(null);
    const [error, setError] = useState("");
    const [appliedCount, setAppliedCount] = useState<number | null>(null);
    const [pending, setPending] = useState<"apply" | "save" | null>(null);
    const { t: translate } = useTranslation();
    const busy = pending !== null;
    const serverRules = useMemo(() => (rulesQuery.data ?? []).map(toRuleEntry), [rulesQuery.data]);

    const current = rules ?? serverRules;
    const loaded = Boolean(rules ?? rulesQuery.data);

    const commit = async (withApply: boolean): Promise<void> => {
        setPending(withApply ? "apply" : "save");
        setError("");

        const nextRules = trimRules(current);
        const saved = await save.mutateAsync({ id: tag.id, rules: nextRules.map((entry) => entry.condition) });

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
            // 保存に成功した後の適用失敗は「保存できなかった」ではなく「適用できなかった」と伝える。
            setError(translate(result.failure === "save" ? "errors.tagRule.applyFailed" : failureKeys[result.failure]));

            return;
        }

        setAppliedCount(result.tagged);
    };

    return (
        <Dialog
            onOpenChange={(open) => {
                // 保存中・適用中は結果を見せ切るため、閉じる操作を受け付けない。
                if (open || pending !== null) return;

                onClose();
            }}
            open
        >
            <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto" showCloseButton={pending === null}>
                <DialogHeader>
                    <DialogTitle>{translate("tag.rulesTitle", { name: tag.name })}</DialogTitle>
                </DialogHeader>
                {loaded && (
                    <TagRulesForm
                        appliedCount={appliedCount}
                        busy={busy}
                        commit={commit}
                        current={current}
                        error={error}
                        onClose={onClose}
                        resetFeedback={() => {
                            setAppliedCount(null);
                            setError("");
                        }}
                        setRules={setRules}
                    />
                )}
                {!loaded &&
                    (rulesQuery.isError ? (
                        <FormError>{translate("errors.tagRule.loadFailed")}</FormError>
                    ) : (
                        <p className="text-sm text-muted-foreground">{translate("tag.ruleLoading")}</p>
                    ))}
            </DialogContent>
        </Dialog>
    );
};

export { TagRuleSettingsDialog };
