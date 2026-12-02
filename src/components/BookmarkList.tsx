import { type ReactNode, useEffect } from "react";
import { BookmarkCardSkeleton } from "./BookmarkCardSkeleton";
import { BookmarkListItem } from "./BookmarkListItem";
import type { BookmarkListResult } from "../hooks/useBookmarkList";
import { Button } from "./ui/button";
import type { SortBy } from "../lib/bookmarkSort";
import { useInView } from "react-intersection-observer";
import { useReaderListScrollRestoration } from "../hooks/useReaderListScrollRestoration";
import { useTranslation } from "react-i18next";
import { useViewportItemCount } from "../hooks/useViewportItemCount";

const bookmarkGrid =
    "mt-6 max-sm:-mt-3 max-sm:-mb-3 grid max-sm:-mx-4 grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-x-6 sm:gap-4";

interface BookmarkGridSkeletonProps {
    count: number;
    gridRef?: (element: HTMLElement | null) => void;
}

const BookmarkGridSkeleton = ({ count, gridRef }: BookmarkGridSkeletonProps): ReactNode => (
    <div aria-hidden="true" className={bookmarkGrid} data-swipe-zone ref={gridRef}>
        {Array.from({ length: count }, (_bookmark, index) => (
            <div className="h-full min-w-0 max-sm:px-4 max-sm:py-3" key={index}>
                <BookmarkCardSkeleton />
            </div>
        ))}
    </div>
);

interface BookmarkListProps extends BookmarkListResult {
    autoLoad?: boolean;
    archived: boolean;
    emptyMessage: string;
    listLabel: string;
    query: string;
    sortBy: SortBy | null;
}

interface BookmarkListFooterProps extends Pick<
    BookmarkListResult,
    "hasNextPage" | "isFetchNextPageError" | "isFetchingNextPage" | "onLoadMore"
> {
    autoLoad: boolean;
    firstViewCount: number;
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

    if (!hasNextPage) {
        return null;
    }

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
            {isFetchNextPageError ? (
                <div className="flex items-center gap-2">
                    <p className="text-sm text-muted-foreground" role="alert">
                        {translate("errors.bookmark.loadFailed")}
                    </p>
                    <Button onClick={onLoadMore} size="sm" type="button" variant="outline">
                        {translate("common.retry")}
                    </Button>
                </div>
            ) : null}
        </div>
    );
};

const BookmarkList = ({
    archived,
    autoLoad = true,
    bookmarks,
    emptyMessage,
    listLabel,
    loadState,
    onRetry,
    query,
    sortBy,
    ...pagination
}: BookmarkListProps): ReactNode => {
    const { t: translate } = useTranslation();
    const { firstViewCount, gridRef } = useViewportItemCount();
    useReaderListScrollRestoration({
        ...pagination,
        loadState
    });

    const showPublishedDate = !query && (sortBy === "publishedNewest" || sortBy === "publishedOldest");
    // 読了時間で並べたときは、登録日の代わりに読了時間を表示する。
    const showReadingTime = !query && (sortBy === "readingTimeLongest" || sortBy === "readingTimeShortest");
    const empty = loadState === "ready" && !bookmarks.length;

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

    if (empty) {
        return (
            <p className="mt-3 text-sm text-muted-foreground">
                {query ? translate("bookmark.noResults") : emptyMessage}
            </p>
        );
    }

    return (
        <>
            {loadState === "error" && (
                <div className="mt-3 max-sm:mb-3 flex items-center gap-2">
                    <p className="text-sm text-muted-foreground" role="alert">
                        {translate("errors.bookmark.loadFailed")}
                    </p>
                    <Button onClick={onRetry} size="sm" type="button" variant="outline">
                        {translate("common.retry")}
                    </Button>
                </div>
            )}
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
                hasNextPage={pagination.hasNextPage}
                isFetchNextPageError={pagination.isFetchNextPageError}
                isFetchingNextPage={pagination.isFetchingNextPage}
                onLoadMore={pagination.onLoadMore}
            />
        </>
    );
};

export { BookmarkList };
