import { useReaderContent, useReaderImageSizes, useReaderScroll } from "../hooks/useReaderNeighbors";
import type { ReactNode } from "react";
import { ReaderArticle } from "./ReaderArticle";
import { ReaderListPreview } from "./ReaderListPreview";
import { ReaderNeighborPane } from "./ReaderNeighborPane";
import { ReaderPullUp } from "./ReaderPullUp";
import { getReaderScrollOffset } from "../lib/readerGestures";
import { useParams } from "@tanstack/react-router";
import { useReaderPageNavigation } from "../hooks/useReaderNavigation";
import { useTranslation } from "react-i18next";

const ReaderPage = (): ReactNode => {
    const { bookmarkId } = useParams({ from: "/_app/reader/$bookmarkId" });
    const bookmark = useReaderContent(bookmarkId);
    const { t: translate } = useTranslation();
    const { context, editingBookmark, finishEditing, gestures, neighbors, pullUpTarget } = useReaderPageNavigation(
        bookmarkId,
        bookmark
    );

    const nextContent = useReaderContent(neighbors.next);
    const prevContent = useReaderContent(neighbors.prev);
    const headingRef = useReaderScroll(bookmarkId, gestures.reset);
    const pane = gestures.paneDirection;

    useReaderImageSizes(bookmark, gestures.containerRef);

    if (!bookmark) return <p className="text-muted-foreground">{translate("reader.notFound")}</p>;

    return (
        <div
            className="relative -mt-4 touch-pan-y overflow-x-clip [-webkit-touch-callout:none] max-md:select-none md:-mt-6"
            data-reader-gesture=""
            data-swipe-zone="true"
            ref={gestures.containerRef}
        >
            {gestures.pullingDown && <ReaderListPreview context={context} />}
            <ReaderPullUp
                editingBookmark={editingBookmark}
                finishEditing={finishEditing}
                pullingUp={gestures.pullingUp}
                pullUpArmed={gestures.pullUpArmed}
                target={pullUpTarget}
            />
            <div className="relative bg-background pt-4 md:pt-6" data-reader-pane="" ref={gestures.currentRef}>
                <ReaderArticle bookmark={bookmark} headingRef={headingRef} showRelated />
            </div>

            {pane && neighbors[pane] && (
                <ReaderNeighborPane
                    content={pane === "next" ? nextContent : prevContent}
                    direction={pane}
                    minHeight={`calc(${getReaderScrollOffset(neighbors[pane]).toString()}px + 100dvh)`}
                    paneRef={gestures.paneRef}
                />
            )}
        </div>
    );
};

export { ReaderPage };
