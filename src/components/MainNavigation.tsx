import { ArchiveIcon, HouseIcon } from "lucide-react";
import { TagNavItem, navLinkClass } from "./TagNavItem";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { TagSummary } from "../lib/tags";
import { useTagListContext } from "../hooks/useTagEditorActions";
import { useTranslation } from "react-i18next";

const homeActiveOptions = {
    exact: true
} as const;

interface MainNavigationProps {
    homeLinkRef?: React.Ref<HTMLAnchorElement>;
    onEditTag: (tag: TagSummary) => void;
    onLongPressTag: (tag: TagSummary) => void;
    onNavigate?: (() => void) | undefined;
    onRulesTag: (tag: TagSummary) => void;
}

const MainNavigation = ({
    homeLinkRef,
    onEditTag,
    onLongPressTag,
    onNavigate,
    onRulesTag
}: MainNavigationProps): ReactNode => {
    const { tags } = useTagListContext();
    const { t: translate } = useTranslation();

    return (
        <nav aria-label={translate("common.mainNavigation")} className="space-y-1 px-3 py-2">
            <Link
                activeOptions={homeActiveOptions}
                className={navLinkClass}
                onClick={onNavigate}
                ref={homeLinkRef}
                to="/"
            >
                <HouseIcon aria-hidden="true" className="size-4" />
                {translate("common.home")}
            </Link>
            <Link className={navLinkClass} onClick={onNavigate} to="/archive">
                <ArchiveIcon aria-hidden="true" className="size-4" />
                {translate("common.archive")}
            </Link>
            {tags.length ? (
                <div className="mt-4 space-y-1">
                    <p className="px-3 text-xs font-semibold text-muted-foreground">{translate("common.tags")}</p>
                    {tags.map((tag) => (
                        <TagNavItem
                            key={tag.id}
                            onEdit={() => {
                                onEditTag(tag);
                            }}
                            onLongPress={() => {
                                onLongPressTag(tag);
                            }}
                            onNavigate={onNavigate}
                            onRules={() => {
                                onRulesTag(tag);
                            }}
                            tag={tag}
                        />
                    ))}
                </div>
            ) : null}
        </nav>
    );
};

export { MainNavigation };
