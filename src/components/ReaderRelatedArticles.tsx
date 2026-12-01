import { GlobeIcon, ImageOffIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Link } from "@tanstack/react-router";
import type { SavedBookmark } from "../lib/bookmark";
import { formatSiteName } from "../lib/localizedNames";
import { useLocale } from "../hooks/useLocale";
import { useRelatedBookmarks } from "../hooks/useRelatedBookmarks";
import { useTranslation } from "react-i18next";

// The row height fits a two-line title (35px), the minimum title-to-site gap (8px), and the
// site row (16px) plus padding, with a pixel of slack. The content never overflows, so
// justify-between pins the site name to the bottom edge — the same edge the stretched
// thumbnail ends at. The stretched height plus aspect-video derives the width, so the crop
// stays exactly 16:9 whatever the row height is.
const thumbnailClass = "h-full aspect-video shrink-0 rounded-sm bg-muted object-cover";

interface RelatedArticleRowProps {
    bookmark: SavedBookmark;
}

const RelatedArticleRow = ({ bookmark }: RelatedArticleRowProps): ReactNode => {
    const [thumbnailFailed, setThumbnailFailed] = useState(false);
    const [faviconFailed, setFaviconFailed] = useState(false);
    const { locale } = useLocale();
    const { t: translate } = useTranslation();
    const hasThumbnail = bookmark.thumbnailFit === "top" || bookmark.thumbnailUrl !== null;

    return (
        <li className="relative flex h-[76px] gap-3 rounded-md py-2 transition-colors hover:bg-muted/50">
            {hasThumbnail && !thumbnailFailed ? (
                <img
                    alt=""
                    className={`${thumbnailClass}${bookmark.thumbnailFit === "top" ? " object-top" : ""}`}
                    decoding="async"
                    loading="lazy"
                    onError={() => {
                        setThumbnailFailed(true);
                    }}
                    src={`/api/thumbnail?id=${bookmark.id}`}
                />
            ) : (
                <div className={`${thumbnailClass} grid place-items-center text-muted-foreground`}>
                    <ImageOffIcon aria-hidden="true" className="size-5" />
                </div>
            )}

            <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                <h3 className="text-sm leading-tight font-semibold">
                    <Link
                        className="rounded-sm after:absolute after:inset-0 after:content-[''] focus-visible:focus-outline"
                        params={{ bookmarkId: bookmark.id }}
                        search
                        state
                        to="/reader/$bookmarkId"
                    >
                        <span className="line-clamp-2 wrap-anywhere">{bookmark.title}</span>
                        <span className="sr-only">{translate("bookmark.opensInReader")}</span>
                    </Link>
                </h3>
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    {faviconFailed ? (
                        <GlobeIcon aria-hidden="true" className="size-3.5 shrink-0" />
                    ) : (
                        <img
                            alt=""
                            className="size-3.5 shrink-0 rounded-full object-cover"
                            decoding="async"
                            height={14}
                            loading="lazy"
                            onError={() => {
                                setFaviconFailed(true);
                            }}
                            src={`/api/favicon?id=${bookmark.id}`}
                            width={14}
                        />
                    )}
                    <span className="truncate">{formatSiteName(bookmark.siteName, locale)}</span>
                </p>
            </div>
        </li>
    );
};

// Reader view ends with a few articles close to the current one in the embedding space. An empty
// or failed load shows nothing: the section is an extra, never a required part of the page.
const ReaderRelatedArticles = ({ bookmarkId }: { bookmarkId: string }): ReactNode => {
    const related = useRelatedBookmarks(bookmarkId);
    const { t: translate } = useTranslation();

    if (!related?.length) {
        return null;
    }

    return (
        <section className="space-y-3">
            <h2 className="text-lg font-semibold">{translate("reader.relatedTitle")}</h2>
            <ul className="space-y-1">
                {related.map((bookmark) => (
                    <RelatedArticleRow bookmark={bookmark} key={bookmark.id} />
                ))}
            </ul>
        </section>
    );
};

export { ReaderRelatedArticles };
