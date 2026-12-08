import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { TagIcon } from "lucide-react";
import { readableTagColor } from "../lib/tagColor";
import { tagNameKey } from "../lib/tags";
import { useTagListContext } from "../hooks/useTagList";
import { useTranslation } from "react-i18next";

const maxVisibleTags = 3;
const firstTagIndex = 0;

interface BookmarkCardTagsProps {
    tags: string[];
}

const BookmarkCardTags = ({ tags }: BookmarkCardTagsProps): ReactNode => {
    const { tags: tagList } = useTagListContext();
    const { t: translate } = useTranslation();
    const colorByKey = new Map(tagList.map((tag) => [tagNameKey(tag.name), tag.color]));

    if (!tags.length) {
        return null;
    }

    return (
        <div className="mt-auto hidden flex-nowrap gap-x-2 pt-1 text-muted-foreground sm:flex">
            {tags.slice(firstTagIndex, maxVisibleTags).map((tag) => (
                <Link
                    aria-label={translate("bookmark.listTag", { tag })}
                    className="relative z-10 inline-flex min-w-0 items-center gap-1 rounded-sm hover:text-foreground focus-visible:focus-outline"
                    key={tag}
                    params={{ tag }}
                    style={{ color: readableTagColor(colorByKey.get(tagNameKey(tag)) ?? null) }}
                    title={tag}
                    to="/tags/$tag"
                >
                    <TagIcon aria-hidden="true" className="size-3.5 shrink-0" />
                    <span className="min-w-0 truncate">{tag}</span>
                </Link>
            ))}
            {tags.length > maxVisibleTags ? <span className="shrink-0">+{tags.length - maxVisibleTags}</span> : null}
        </div>
    );
};

export { BookmarkCardTags };
