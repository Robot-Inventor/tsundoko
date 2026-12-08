import { PencilIcon, SparklesIcon } from "lucide-react";
import { type TagChange, TagEditDialog } from "./TagEditDialog";
import { type TagSummary, tagNameKey } from "../lib/tags";
import { useNavigate, useParams } from "@tanstack/react-router";
import { ActionDrawer } from "./ActionDrawer";
import { OfflineBanner } from "./OfflineBanner";
import type { ReactNode } from "react";
import { TagRuleSettingsDialog } from "./TagRuleSettingsDialog";
import { useTranslation } from "react-i18next";

interface LayoutTagDialogsProps {
    actionsTag: TagSummary | null;
    editingTag: TagSummary | null;
    rulesTag: TagSummary | null;
    setActionsTag: (tag: TagSummary | null) => void;
    setEditingTag: (tag: TagSummary | null) => void;
    setRulesTag: (tag: TagSummary | null) => void;
    shownActionsTag: TagSummary | null;
}

const LayoutTagDialogs = ({
    actionsTag,
    editingTag,
    rulesTag,
    setActionsTag,
    setEditingTag,
    setRulesTag,
    shownActionsTag
}: LayoutTagDialogsProps): ReactNode => {
    const navigate = useNavigate();
    const params = useParams({ strict: false });
    const { t: translate } = useTranslation();
    const currentTag = typeof params.tag === "string" ? params.tag : "";

    const followRenamedTag = ({ from, to }: TagChange): void => {
        if (currentTag && tagNameKey(currentTag) === tagNameKey(from)) {
            void navigate({
                params: {
                    tag: to
                },
                replace: true,
                search: true,
                to: "/tags/$tag"
            });
        }
    };

    const leaveDeletedTag = (name: string): void => {
        if (currentTag && tagNameKey(currentTag) === tagNameKey(name)) {
            void navigate({ replace: true, to: "/" });
        }
    };

    return (
        <>
            <ActionDrawer
                actions={
                    shownActionsTag
                        ? [
                              {
                                  deferUntilClosed: true,
                                  icon: PencilIcon,
                                  label: translate("tag.edit"),
                                  onSelect: (): void => {
                                      setEditingTag(shownActionsTag);
                                  }
                              },
                              {
                                  deferUntilClosed: true,
                                  icon: SparklesIcon,
                                  label: translate("tag.rules"),
                                  onSelect: (): void => {
                                      setRulesTag(shownActionsTag);
                                  }
                              }
                          ]
                        : []
                }
                onOpenChange={(open): void => {
                    if (!open) {
                        setActionsTag(null);
                    }
                }}
                open={actionsTag !== null}
                title={shownActionsTag?.name ?? ""}
            />

            {editingTag ? (
                <TagEditDialog
                    key={editingTag.id}
                    onClose={() => {
                        setEditingTag(null);
                    }}
                    onDeleted={leaveDeletedTag}
                    onSaved={followRenamedTag}
                    tag={editingTag}
                />
            ) : null}

            {rulesTag ? (
                <TagRuleSettingsDialog
                    key={rulesTag.id}
                    onClose={() => {
                        setRulesTag(null);
                    }}
                    tag={rulesTag}
                />
            ) : null}
            <OfflineBanner />
        </>
    );
};

export { LayoutTagDialogs };
