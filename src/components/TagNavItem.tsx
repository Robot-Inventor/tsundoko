import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { EllipsisVerticalIcon, PencilIcon, SparklesIcon, TagIcon } from "lucide-react";
import { Button } from "./ui/button";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { TagSummary } from "../lib/tags";
import { cn } from "../lib/utils";
import { readableTagColor } from "../lib/tagColor";
import { useLongPress } from "../hooks/useLongPress";
import { useTranslation } from "react-i18next";

const navLinkClass =
    "flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold hover:bg-sidebar-accent focus-visible:focus-outline data-[status=active]:bg-foreground/10 dark:data-[status=active]:bg-foreground/20";

interface TagNavItemProps {
    onEdit: () => void;
    onLongPress: () => void;
    onNavigate?: (() => void) | undefined;
    onRules: () => void;
    tag: TagSummary;
}

const TagNavItem = ({ onEdit, onLongPress, onNavigate, onRules, tag }: TagNavItemProps): ReactNode => {
    const longPress = useLongPress(onLongPress);
    const { t: translate } = useTranslation();

    return (
        <div
            className="group/tag relative select-none rounded-lg hover:bg-sidebar-accent [-webkit-touch-callout:none]"
            {...longPress}
        >
            <Link className={cn(navLinkClass, "pe-10")} onClick={onNavigate} params={{ tag: tag.name }} to="/tags/$tag">
                <TagIcon
                    aria-hidden="true"
                    className="size-4 shrink-0"
                    style={{ color: readableTagColor(tag.color) }}
                />
                <span className="truncate">{tag.name}</span>
            </Link>
            <DropdownMenu>
                <DropdownMenuTrigger
                    aria-label={translate("tag.menuLabel", { name: tag.name })}
                    render=<Button
                        className="pointer-events-none absolute end-1 top-1/2 size-9 -translate-y-1/2 opacity-0 transition-opacity group-focus-within/tag:pointer-events-auto group-focus-within/tag:opacity-100 group-hover/tag:pointer-events-auto group-hover/tag:opacity-100 hover:bg-background focus-visible:pointer-events-auto focus-visible:opacity-100 aria-expanded:bg-background aria-expanded:pointer-events-auto aria-expanded:opacity-100 dark:hover:bg-background motion-reduce:transition-none"
                        size="icon-sm"
                        variant="ghost"
                    />
                >
                    <EllipsisVerticalIcon aria-hidden="true" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={onEdit}>
                        <PencilIcon aria-hidden="true" />
                        {translate("tag.edit")}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={onRules}>
                        <SparklesIcon aria-hidden="true" />
                        {translate("tag.rules")}
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
};

export { navLinkClass, TagNavItem };
