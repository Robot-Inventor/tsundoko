// oxlint-disable import/max-dependencies -- The card composes layout, menu, and locale concerns.
import { Card, CardFooter, CardHeader } from "./ui/Card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { EllipsisVerticalIcon, GlobeIcon, ImageOffIcon, TagIcon } from "lucide-react";
import { Link, useNavigate, useParams, useRouter } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import {
    cardLayoutClass,
    contentLayoutClass,
    footerLayoutClass,
    headerLayoutClass,
    thumbnailLayoutClass
} from "./bookmarkCardLayout";
import { formatDateTime, formatPublishedAt } from "../lib/dateFormat";
import type { Bookmark } from "../lib/bookmark";
import { formatSiteName } from "../lib/localizedNames";
import { getBookmarkCardActions } from "./bookmarkCardActions";
import { readableTagColor } from "../lib/tagColor";
import { serializeReaderListContext } from "../lib/readerListContext";
import { tagNameKey } from "../lib/tags";
import { useBookmarkActions } from "../hooks/useBookmarkActions";
import { useLocale } from "../hooks/useLocale";
import { useSearchContext } from "../hooks/useSearch";
import { useTagListContext } from "../hooks/useTagList";
import { useTranslation } from "react-i18next";

// Mobile: Feedly/X-style media object (thumbnail left, cropped to card height); sm and up: full-width thumbnail on top.
// h-full keeps the img stretched to the wrapper so wide screens keep the center crop; the
// wrapper owns the rounding because overflow-hidden clips it from the children.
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
        // Hover-only action menu (touch devices use the long-press drawer); the stretched title
        // link sits underneath, so the trigger needs its own stacking level.
        <DropdownMenu>
            <DropdownMenuTrigger
                aria-label={translate("common.bookmarkMenuLabel", { title: bookmark.title })}
                // Top-left on the mobile thumbnail, top-right on the desktop thumbnail.
                className="pointer-events-none absolute left-1.5 top-1.5 z-10 grid size-7 place-items-center rounded-full bg-black/50 text-white opacity-0 transition-[background-color,opacity] hover:bg-black/70 right-auto focus-visible:pointer-events-auto focus-visible:opacity-100 focus-visible:focus-outline aria-expanded:pointer-events-auto aria-expanded:opacity-100 group-hover/card:pointer-events-auto group-hover/card:opacity-100 sm:left-auto sm:right-1.5 [@media(hover:none)]:hidden"
            >
                <EllipsisVerticalIcon aria-hidden="true" className="size-4" />
            </DropdownMenuTrigger>
            {/* The trigger is a small icon, so the menu sizes itself to its labels rather than
                to the anchor width and never wraps them. */}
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
        // One row only: longer tags ellipsize instead of wrapping, and the trailing +N keeps
        // the count of tags hidden past maxVisibleTags visible.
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
    // The tag is only present on the tag route, so the context resolves per page.
    const params = useParams({ strict: false });
    const { query } = useSearchContext();
    const { t: translate } = useTranslation();

    return (
        <h2 className="font-heading text-base leading-snug font-semibold">
            <a
                className="block rounded-sm after:absolute after:inset-0 after:content-[''] focus-visible:focus-outline"
                href={bookmark.url}
                onClick={(event) => {
                    // Middle click and modified clicks keep the anchor's native new-tab behaviour;
                    // only a plain click changes destination in reader mode.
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
                    // The reader follows the list it was opened from and closes back onto it.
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
                            scope: archived ? "archived" : "active",
                            tag: typeof params.tag === "string" ? params.tag : ""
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
}

const BookmarkCard = ({
    archived,
    bookmark,
    eager,
    onEdit,
    readerMode,
    showPublishedDate
}: BookmarkCardProps): ReactNode => {
    const [thumbnailFailed, setThumbnailFailed] = useState(false);
    const [faviconFailed, setFaviconFailed] = useState(false);
    const { locale } = useLocale();
    const hasThumbnail = bookmark.thumbnailFit === "top" || bookmark.thumbnailUrl !== null;
    // Undated bookmarks show no date at all when the list is sorted by publication date.
    const displayedAt = showPublishedDate ? bookmark.publishedAt : bookmark.addedAt;

    // sm:border instead of the base ring: the grid item's overflow-clip cuts a ring painted
    // outside the card once it fills the row, and an inset ring would be covered by the
    // flush thumbnail; a real border sits in the card's own border box, which overflow-hidden never clips.
    // The card spans its full cell on mobile (the grid is full-bleed there) and stays
    // transparent; the swipe margins live on the wrapping swipe container.
    return (
        <Card className={cardLayoutClass}>
            <div className={thumbnailLayoutClass}>
                {hasThumbnail && !thumbnailFailed ? (
                    <img
                        alt=""
                        className={`${thumbnailClass}${bookmark.thumbnailFit === "top" ? " object-top" : ""}`}
                        decoding="async"
                        loading={eager ? "eager" : "lazy"}
                        onError={() => {
                            setThumbnailFailed(true);
                        }}
                        src={`/api/thumbnail?id=${bookmark.id}`}
                    />
                ) : (
                    <div className={`${thumbnailClass} grid place-items-center text-muted-foreground`}>
                        <ImageOffIcon aria-hidden="true" className="size-7" />
                    </div>
                )}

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
                    {/* Inside the header so the first tag shares the title's left edge. Compact mobile rows hide it. */}
                    <BookmarkCardTags tags={bookmark.tags} />
                </CardHeader>

                <CardFooter className={footerLayoutClass}>
                    <span className="flex min-w-0 items-center gap-1.5">
                        {faviconFailed ? (
                            <GlobeIcon aria-hidden="true" className="size-4 shrink-0" />
                        ) : (
                            <img
                                alt=""
                                className="size-4 shrink-0 rounded-full object-cover"
                                decoding="async"
                                height={16}
                                loading={eager ? "eager" : "lazy"}
                                onError={() => {
                                    setFaviconFailed(true);
                                }}
                                src={`/api/favicon?id=${bookmark.id}`}
                                width={16}
                            />
                        )}
                        <span className="truncate">{formatSiteName(bookmark.siteName, locale)}</span>
                    </span>
                    {displayedAt && (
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
