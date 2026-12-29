import { useReaderContent, useReaderScroll } from "../hooks/useReaderNeighbors";
import type { ReactNode } from "react";
import { ReaderArticle } from "./ReaderArticle";
import { ReaderListPreview } from "./ReaderListPreview";
import { ReaderNeighborPane } from "./ReaderNeighborPane";
import { getReaderScrollOffset } from "../lib/readerGestures";
import { swipeRevealStyles } from "./swipeRevealStyles";
import { useParams } from "@tanstack/react-router";
import { useReaderPageNavigation } from "../hooks/useReaderNavigation";
import { useTranslation } from "react-i18next";

const ReaderPage = (): ReactNode => {
    const { bookmarkId } = useParams({ from: "/app/reader/$bookmarkId" });
    const bookmark = useReaderContent(bookmarkId);
    const { t: translate } = useTranslation();
    const { context, gestures, neighbors } = useReaderPageNavigation(bookmarkId, bookmark);

    const nextContent = useReaderContent(neighbors.next);
    const prevContent = useReaderContent(neighbors.prev);
    const headingRef = useReaderScroll(bookmarkId, gestures.reset);
    const pane = gestures.paneDirection;

    if (!bookmark) return <p className="text-muted-foreground">{translate("reader.notFound")}</p>;

    const revealStyle = swipeRevealStyles[bookmark.archived ? "unarchive" : "archive"];
    const RevealIcon = revealStyle.icon;

    return (
        <div
            className="relative -mt-4 touch-pan-y overflow-x-clip [-webkit-touch-callout:none] max-md:select-none md:-mt-6"
            data-reader-gesture=""
            data-swipe-zone="true"
            ref={gestures.containerRef}
        >
            {gestures.pullingDown && <ReaderListPreview context={context} />}
            {gestures.pullingUp && (
                <div
                    aria-hidden="true"
                    className={`fixed inset-x-0 bottom-0 flex h-[calc(var(--reader-pull-up,0px)_+_(1rem_+_env(safe-area-inset-bottom))*var(--reader-pull-up-visible,0))] items-center justify-center transition-[height] duration-(--reader-reveal-duration) ease-out md:h-[calc(var(--reader-pull-up,0px)_+_1.5rem*var(--reader-pull-up-visible,0))] ${revealStyle.backgroundClass}`}
                    inert
                >
                    <span
                        className="grid place-items-center text-white transition-[opacity,scale] duration-200 ease-out data-[hidden=true]:scale-25 data-[hidden=true]:opacity-0"
                        data-hidden={!gestures.pullUpArmed}
                    >
                        <RevealIcon aria-hidden="true" className="size-7" />
                    </span>
                </div>
            )}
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
