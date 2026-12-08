import { formatDateTime, formatPublishedAt } from "../lib/dateFormat";
import type { Bookmark } from "../lib/bookmark";
import { BookmarkSite } from "./BookmarkImages";
import { CardFooter } from "./ui/Card";
import type { ReactNode } from "react";
import { footerLayoutClass } from "./bookmarkCardLayout";
import { useLocale } from "../hooks/useLocale";
import { useTranslation } from "react-i18next";

interface BookmarkCardMetadataProps {
    bookmark: Bookmark;
    eager: boolean;
    showPublishedDate: boolean;
    showReadingTime: boolean;
}

const BookmarkCardMetadata = ({
    bookmark,
    eager,
    showPublishedDate,
    showReadingTime
}: BookmarkCardMetadataProps): ReactNode => {
    const { locale } = useLocale();
    const { t: translate } = useTranslation();
    const displayedAt = showPublishedDate ? bookmark.publishedAt : bookmark.addedAt;

    return (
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
    );
};

export { BookmarkCardMetadata };
