// oxlint-disable import/max-dependencies -- Restoration needs the rendered list height and pagination state.
import { type ReactNode, useEffect } from "react";
import type { Bookmark } from "../lib/bookmark";
import { BookmarkCardSkeleton } from "./BookmarkCardSkeleton";
import { BookmarkListItem } from "./BookmarkListItem";
import { Button } from "./ui/button";
import type { LoadState } from "../hooks/useBookmarkList";
import type { SortBy } from "../lib/bookmarkSort";
import { useInView } from "react-intersection-observer";
import { useReaderListScrollRestoration } from "../hooks/useReaderListScrollRestoration";
import { useTranslation } from "react-i18next";
import { useViewportItemCount } from "../hooks/useViewportItemCount";

// Rows are full-bleed on mobile so the swipe gesture, the sliding card, and the reveal
// background span the screen edges. The vertical half of the row gap rides on the cards
// themselves (BookmarkListItem's max-sm:py-3), so the base gap is horizontal-only;
// max-sm:-mt-3 cancels the first row's top padding strip and max-sm:-mb-3 the last
// row's bottom strip, so the list starts and ends flush with the card edges. The grids
// carry data-swipe-zone so the menu gesture also treats the gutters as part of the rows.
const bookmarkGrid =
    "mt-6 max-sm:-mt-3 max-sm:-mb-3 grid max-sm:-mx-4 grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-x-6 sm:gap-4";

interface BookmarkGridSkeletonProps {
    count: number;
    gridRef?: (element: HTMLElement | null) => void;
}

const BookmarkGridSkeleton = ({ count, gridRef }: BookmarkGridSkeletonProps): ReactNode => (
    <div aria-hidden="true" className={bookmarkGrid} data-swipe-zone ref={gridRef}>
        {Array.from({ length: count }, (_bookmark, index) => (
            // The wrapper carries the same mobile swipe margins as a real item's card.
            <div className="h-full min-w-0 max-sm:px-4 max-sm:py-3" key={index}>
                <BookmarkCardSkeleton />
            </div>
        ))}
    </div>
);

interface BookmarkListFooterProps {
    autoLoad: boolean;
    count: number;
    hasNextPage: boolean;
    isFetchNextPageError: boolean;
    isFetchingNextPage: boolean;
    onLoadMore: () => void;
}

// The sentinel sits one screen below the end of the list: entering it starts the next page fetch
// early, so the user keeps scrolling through loaded rows instead of waiting on a skeleton.
const BookmarkListFooter = ({
    autoLoad,
    count,
    hasNextPage,
    isFetchNextPageError,
    isFetchingNextPage,
    onLoadMore
}: BookmarkListFooterProps): ReactNode => {
    const { t: translate } = useTranslation();
    const { ref, inView } = useInView({ rootMargin: "800px 0px" });
    const canLoadMore = autoLoad && inView && hasNextPage;
    const shouldLoadMore = canLoadMore && !isFetchingNextPage && !isFetchNextPageError;

    useEffect(() => {
        if (shouldLoadMore) {
            onLoadMore();
        }
    }, [onLoadMore, shouldLoadMore]);

    if (!hasNextPage) {
        return null;
    }

    return (
        <div className="mt-3" ref={ref}>
            {isFetchingNextPage && (
                <>
                    <p className="sr-only" role="status">
                        {translate("bookmark.loading")}
                    </p>
                    <BookmarkGridSkeleton count={count} />
                </>
            )}
            {isFetchNextPageError && (
                <div className="flex items-center gap-2">
                    <p className="text-sm text-muted-foreground" role="alert">
                        {translate("errors.bookmark.loadFailed")}
                    </p>
                    <Button onClick={onLoadMore} size="sm" type="button" variant="outline">
                        {translate("common.retry")}
                    </Button>
                </div>
            )}
        </div>
    );
};

interface BookmarkListProps {
    autoLoad?: boolean;
    archived: boolean;
    bookmarks: Bookmark[];
    emptyMessage: string;
    hasNextPage: boolean;
    isFetchNextPageError: boolean;
    isFetchingNextPage: boolean;
    listLabel: string;
    loadState: LoadState;
    onLoadMore: () => void;
    onRetry: () => void;
    query: string;
    sortBy: SortBy | null;
}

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
    useReaderListScrollRestoration({
        hasNextPage,
        isFetchNextPageError,
        isFetchingNextPage,
        loadState,
        onLoadMore
    });

    // Search keeps relevance order and hides the sort menu, so only a plain published-date list
    // swaps the card's added date for the publication date.
    const showPublishedDate = !query && (sortBy === "publishedNewest" || sortBy === "publishedOldest");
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
                // max-sm:mb-3 offsets the grid's max-sm:-mt-3, which would otherwise seat
                // the first card flush against this banner's bottom edge.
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
                        />
                    ))}
                </ul>
            )}
            <BookmarkListFooter
                autoLoad={autoLoad}
                count={firstViewCount}
                hasNextPage={hasNextPage}
                isFetchNextPageError={isFetchNextPageError}
                isFetchingNextPage={isFetchingNextPage}
                onLoadMore={onLoadMore}
            />
        </>
    );
};

export { BookmarkList };
