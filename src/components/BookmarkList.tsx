import { type ReactNode, useEffect } from "react";
import { BookmarkCardSkeleton } from "./BookmarkCardSkeleton";
import { BookmarkListItem } from "./BookmarkListItem";
import type { BookmarkListResult } from "../hooks/useBookmarkList";
import { Button } from "./ui/button";
import type { SortBy } from "../lib/bookmark";
import { useInView } from "react-intersection-observer";
import { useReaderListScrollRestoration } from "../hooks/useReaderNavigation";
import { useTranslation } from "react-i18next";
import { useViewportItemCount } from "../hooks/useSearch";

const bookmarkGrid =
    "mt-6 max-sm:-mt-3 max-sm:-mb-3 sm:-mb-4 grid max-sm:-mx-4 grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-x-6 sm:gap-x-4";

interface BookmarkGridSkeletonProps {
    count: number;
    gridRef?: (element: HTMLElement | null) => void;
}

const BookmarkGridSkeleton = ({ count, gridRef }: BookmarkGridSkeletonProps): ReactNode => (
    <div aria-hidden="true" className={bookmarkGrid} data-swipe-zone ref={gridRef}>
        {Array.from({ length: count }, (_bookmark, index) => (
            <div className="h-full min-w-0 pb-4 max-sm:px-4 max-sm:pt-3 max-sm:pb-3" key={index}>
                <BookmarkCardSkeleton />
            </div>
        ))}
    </div>
);

const LoadError = ({ className, onRetry }: { className?: string; onRetry: () => void }): ReactNode => {
    const { t: translate } = useTranslation();

    return (
        <div className={`flex items-center gap-2${className ? ` ${className}` : ""}`}>
            <p className="text-sm text-muted-foreground" role="alert">
                {translate("errors.bookmark.loadFailed")}
            </p>
            <Button onClick={onRetry} size="sm" type="button" variant="outline">
                {translate("common.retry")}
            </Button>
        </div>
    );
};

interface BookmarkListProps extends BookmarkListResult {
    autoLoad?: boolean;
    archived: boolean;
    emptyMessage: string;
    listLabel: string;
    query: string;
    sortBy: SortBy | null;
}

const matchesSort = (sortBy: SortBy | null, query: string, prefix: string): boolean =>
    !query && Boolean(sortBy?.startsWith(prefix));

interface BookmarkListFooterProps {
    autoLoad: boolean;
    firstViewCount: number;
    hasNextPage: boolean;
    isFetchNextPageError: boolean;
    isFetchingNextPage: boolean;
    onLoadMore: () => void;
}

const BookmarkListFooter = ({
    autoLoad,
    firstViewCount,
    hasNextPage,
    isFetchNextPageError,
    isFetchingNextPage,
    onLoadMore
}: BookmarkListFooterProps): ReactNode => {
    const { t: translate } = useTranslation();
    const { ref: footerRef, inView } = useInView({ rootMargin: "800px 0px" });
    const shouldLoadMore = autoLoad && inView && hasNextPage && !isFetchingNextPage && !isFetchNextPageError;

    useEffect(() => {
        if (shouldLoadMore) {
            onLoadMore();
        }
    }, [onLoadMore, shouldLoadMore]);

    if (!hasNextPage) return null;

    return (
        <div className="mt-3" ref={footerRef}>
            {isFetchingNextPage ? (
                <>
                    <p className="sr-only" role="status">
                        {translate("bookmark.loading")}
                    </p>
                    <BookmarkGridSkeleton count={firstViewCount} />
                </>
            ) : null}
            {isFetchNextPageError ? <LoadError onRetry={onLoadMore} /> : null}
        </div>
    );
};

const BookmarkList = ({
    archived,
    autoLoad = true,
    bookmarks,
    emptyMessage,
    hasNextPage,
    isFetchNextPageError,
    isFetchingNextPage,
    listLabel,
    loadState,
    onLoadMore,
    onRetry,
    query,
    sortBy
}: BookmarkListProps): ReactNode => {
    const { t: translate } = useTranslation();
    const { firstViewCount, gridRef } = useViewportItemCount();
    useReaderListScrollRestoration({ hasNextPage, isFetchNextPageError, isFetchingNextPage, loadState, onLoadMore });

    const showPublishedDate = matchesSort(sortBy, query, "published");
    const showReadingTime = matchesSort(sortBy, query, "readingTime");

    if (loadState === "loading" && !bookmarks.length) {
        return (
            <>
                <p className="sr-only" role="status">
                    {translate("bookmark.loading")}
                </p>
                <BookmarkGridSkeleton count={firstViewCount} gridRef={gridRef} />
            </>
        );
    }

    if (loadState === "ready" && !bookmarks.length) {
        return (
            <p className="mt-3 text-sm text-muted-foreground">
                {query ? translate("bookmark.noResults") : emptyMessage}
            </p>
        );
    }

    return (
        <>
            {loadState === "error" && <LoadError className="mt-3 max-sm:mb-3" onRetry={onRetry} />}
            {Boolean(bookmarks.length) && (
                <ul
                    aria-label={query ? translate("bookmark.searchResults") : listLabel}
                    className={bookmarkGrid}
                    data-swipe-zone
                    ref={gridRef}
                >
                    {bookmarks.map((bookmark, index) => (
                        <BookmarkListItem
                            archived={archived}
                            bookmark={bookmark}
                            eager={index < firstViewCount}
                            key={bookmark.id}
                            showPublishedDate={showPublishedDate}
                            showReadingTime={showReadingTime}
                        />
                    ))}
                </ul>
            )}
            <BookmarkListFooter
                autoLoad={autoLoad}
                firstViewCount={firstViewCount}
                hasNextPage={hasNextPage}
                isFetchNextPageError={isFetchNextPageError}
                isFetchingNextPage={isFetchingNextPage}
                onLoadMore={onLoadMore}
            />
        </>
    );
};

export { BookmarkList };
