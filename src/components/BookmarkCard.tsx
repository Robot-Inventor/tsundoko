// oxlint-disable import/max-dependencies -- The card composes layout, menu, and locale concerns.

import { BookmarkSite, BookmarkThumbnail } from "./BookmarkImages";
import { Card, CardFooter, CardHeader } from "./ui/Card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { EllipsisVerticalIcon, TagIcon } from "lucide-react";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import {
    cardLayoutClass,
    contentLayoutClass,
    footerLayoutClass,
    headerLayoutClass,
    thumbnailLayoutClass
} from "./bookmarkCardLayout";
import { formatDateTime, formatPublishedAt } from "../lib/dateFormat";
import { isReaderTransitionSource, markReaderTransitionSource } from "../lib/readerTransition";
import type { Bookmark } from "../lib/bookmark";
import type { ReactNode } from "react";
import { getBookmarkCardActions } from "./bookmarkCardActions";
import { getTagParam } from "../lib/page-title";
import { readableTagColor } from "../lib/tagColor";
import { serializeReaderListContext } from "../lib/readerListContext";
import { tagNameKey } from "../lib/tags";
import { useBookmarkActions } from "../hooks/useBookmarkActions";
import { useLocale } from "../hooks/useLocale";
import { useSearchContext } from "../hooks/useSearch";
import { useTagListContext } from "../hooks/useTagList";
import { useTranslation } from "react-i18next";

const thumbnailClass = "aspect-video h-full w-full bg-muted object-cover";
const maxVisibleTags = 3;
const firstTagIndex = 0;

interface BookmarkCardMenuProps {
    archived: boolean;
    bookmark: Bookmark;
    onEdit: () => void;
    readerMode: boolean;
}

const BookmarkCardMenu = ({ archived, bookmark, onEdit, readerMode }: BookmarkCardMenuProps): ReactNode => {
    const { requestAction } = useBookmarkActions();
    const { t: translate } = useTranslation();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                aria-label={translate("common.bookmarkMenuLabel", { title: bookmark.title })}
                className="pointer-events-none absolute left-1.5 top-1.5 z-10 grid size-7 place-items-center rounded-full bg-black/50 text-white opacity-0 transition-[background-color,opacity] hover:bg-black/70 right-auto focus-visible:pointer-events-auto focus-visible:opacity-100 focus-visible:focus-outline aria-expanded:pointer-events-auto aria-expanded:opacity-100 group-hover/card:pointer-events-auto group-hover/card:opacity-100 sm:left-auto sm:right-1.5 [@media(hover:none)]:hidden"
            >
                <EllipsisVerticalIcon aria-hidden="true" className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto whitespace-nowrap">
                {getBookmarkCardActions({
                    archived,
                    bookmark,
                    onAction: requestAction,
                    onEdit,
                    readerMode
                }).map(({ icon: Icon, label, onSelect, variant }) => (
                    <DropdownMenuItem key={label} onClick={onSelect} variant={variant ?? "default"}>
                        <Icon aria-hidden="true" />
                        {label}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
};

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

const primaryMouseButton = 0;

interface BookmarkCardTitleProps {
    archived: boolean;
    bookmark: Bookmark;
    readerMode: boolean;
}

const BookmarkCardTitle = ({ archived, bookmark, readerMode }: BookmarkCardTitleProps): ReactNode => {
    const navigate = useNavigate();
    const router = useRouter();
    const { query, readingTime } = useSearchContext();
    const { t: translate } = useTranslation();

    return (
        <h2 className="font-heading text-base leading-snug font-semibold">
            <a
                className="block rounded-sm after:absolute after:inset-0 after:content-[''] focus-visible:focus-outline"
                href={bookmark.url}
                onClick={(event) => {
                    const isPlainClick =
                        event.button === primaryMouseButton &&
                        !event.ctrlKey &&
                        !event.metaKey &&
                        !event.shiftKey &&
                        !event.altKey;

                    if (!readerMode || !isPlainClick) {
                        return;
                    }

                    event.preventDefault();
                    document.querySelectorAll("[data-reader-card-source]").forEach((named) => {
                        named.removeAttribute("data-reader-card-source");
                    });

                    event.currentTarget.closest("[data-slot='card']")?.setAttribute("data-reader-card-source", "");
                    markReaderTransitionSource(bookmark.id);
                    const source = router.state.location;
                    const grid = event.currentTarget.closest("ul");
                    const header = document.querySelector("header");
                    const gridOffset =
                        grid && header
                            ? header.getBoundingClientRect().bottom - grid.getBoundingClientRect().top
                            : window.scrollY;

                    void navigate({
                        params: {
                            bookmarkId: bookmark.id
                        },
                        search: serializeReaderListContext({
                            query,
                            readingTime,
                            scope: archived ? "archived" : "active",
                            tag: getTagParam(source.pathname) ?? ""
                        }),
                        state: {
                            readerSourceGridOffset: gridOffset,
                            readerSourceScrollKey: router.options.getScrollRestorationKey?.(source) ?? source.href,
                            readerSourceScrollY: window.scrollY
                        },
                        to: "/reader/$bookmarkId"
                    });
                }}
                rel="noopener noreferrer"
                target="_blank"
            >
                <span className="line-clamp-3 wrap-anywhere sm:line-clamp-2">{bookmark.title}</span>
                <span className="sr-only">
                    {translate(readerMode ? "bookmark.opensInReader" : "common.opensInNewTab")}
                </span>
            </a>
        </h2>
    );
};

interface BookmarkCardProps {
    archived: boolean;
    bookmark: Bookmark;
    eager: boolean;
    onEdit: () => void;
    readerMode: boolean;
    showPublishedDate: boolean;
    showReadingTime: boolean;
}

const BookmarkCard = ({
    archived,
    bookmark,
    eager,
    onEdit,
    readerMode,
    showPublishedDate,
    showReadingTime
}: BookmarkCardProps): ReactNode => {
    const { locale } = useLocale();
    const { t: translate } = useTranslation();
    const displayedAt = showPublishedDate ? bookmark.publishedAt : bookmark.addedAt;

    return (
        <Card className={cardLayoutClass} data-reader-card-source={isReaderTransitionSource(bookmark.id) ? "" : null}>
            <div className={thumbnailLayoutClass}>
                <BookmarkThumbnail bookmark={bookmark} className={thumbnailClass} eager={eager} />
                <BookmarkCardMenu archived={archived} bookmark={bookmark} onEdit={onEdit} readerMode={readerMode} />
            </div>

            <div className={contentLayoutClass}>
                <CardHeader className={headerLayoutClass}>
                    <BookmarkCardTitle archived={archived} bookmark={bookmark} readerMode={readerMode} />
                    {bookmark.description && (
                        <p className="hidden wrap-anywhere text-muted-foreground sm:line-clamp-3">
                            {bookmark.description}
                        </p>
                    )}
                    <BookmarkCardTags tags={bookmark.tags} />
                </CardHeader>

                <CardFooter className={footerLayoutClass}>
                    <span className="flex min-w-0 items-center gap-1.5">
                        <BookmarkSite bookmark={bookmark} eager={eager} />
                    </span>
                    {showReadingTime
                        ? bookmark.readingTime !== null && (
                              <span className="shrink-0">
                                  {translate("bookmark.readingTimeBadge", { minutes: bookmark.readingTime })}
                              </span>
                          )
                        : displayedAt && (
                              <time className="shrink-0" dateTime={displayedAt.toISOString()}>
                                  {showPublishedDate
                                      ? formatPublishedAt(locale, displayedAt.toISOString(), "")
                                      : formatDateTime(locale, displayedAt.toISOString(), "")}
                              </time>
                          )}
                </CardFooter>
            </div>
        </Card>
    );
};

export { BookmarkCard };
