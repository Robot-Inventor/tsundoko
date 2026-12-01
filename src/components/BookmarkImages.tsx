import { GlobeIcon, ImageOffIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import type { SavedBookmark } from "../lib/bookmark";
import { formatSiteName } from "../lib/localizedNames";
import { useLocale } from "../hooks/useLocale";

interface ThumbnailProps {
    bookmark: Pick<SavedBookmark, "id" | "thumbnailFit" | "thumbnailUrl">;
    className: string;
    compact?: boolean;
    eager?: boolean;
}

const BookmarkThumbnail = ({ bookmark, className, compact, eager }: ThumbnailProps): ReactNode => {
    const [failed, setFailed] = useState(false);
    const top = bookmark.thumbnailFit === "top";
    const showImage = !failed && (top || bookmark.thumbnailUrl !== null);

    return showImage ? (
        <img
            alt=""
            className={`${className}${top ? " object-top" : ""}`}
            decoding="async"
            loading={eager ? "eager" : "lazy"}
            onError={() => {
                setFailed(true);
            }}
            src={`/api/thumbnail?id=${bookmark.id}`}
        />
    ) : (
        <div className={`${className} grid place-items-center text-muted-foreground`}>
            <ImageOffIcon aria-hidden="true" className={compact ? "size-5" : "size-7"} />
        </div>
    );
};

interface BookmarkSiteProps {
    bookmark: Pick<SavedBookmark, "id" | "siteName">;
    compact?: boolean;
    eager?: boolean;
}

const compactIconSize = 14;
const defaultIconSize = 16;

const BookmarkSite = ({ bookmark, compact, eager }: BookmarkSiteProps): ReactNode => {
    const [failed, setFailed] = useState(false);
    const { locale } = useLocale();
    const size = compact ? compactIconSize : defaultIconSize;
    const iconClass = compact ? "size-3.5 shrink-0" : "size-4 shrink-0";

    return (
        <>
            {failed ? (
                <GlobeIcon aria-hidden="true" className={iconClass} />
            ) : (
                <img
                    alt=""
                    className={`${iconClass} rounded-full object-cover`}
                    decoding="async"
                    height={size}
                    loading={eager ? "eager" : "lazy"}
                    onError={() => {
                        setFailed(true);
                    }}
                    src={`/api/favicon?id=${bookmark.id}`}
                    width={size}
                />
            )}
            <span className="truncate">{formatSiteName(bookmark.siteName, locale)}</span>
        </>
    );
};

export { BookmarkSite, BookmarkThumbnail };
