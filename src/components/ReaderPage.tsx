// oxlint-disable import/max-dependencies -- The reader page wires navigation, gestures, and article rendering together.
import "@pierre/words/styles.css";
import { type NeighborDirection, useReaderGestures } from "../hooks/useReaderGestures";
import { type ReactNode, useEffect, useMemo, useRef } from "react";
import { formatDateTime, formatPublishedAt } from "../lib/dateFormat";
import { useParams, useSearch } from "@tanstack/react-router";
import { ExternalLinkIcon } from "lucide-react";
import { Markdown } from "@pierre/words/react";
import type { ReaderContent } from "../lib/readerContent";
import { ReaderListPreview } from "./ReaderListPreview";
import { ReaderRelatedArticles } from "./ReaderRelatedArticles";
import { ReaderTags } from "./ReaderTags";
import { Skeleton } from "./ui/skeleton";
import { buttonVariants } from "./ui/button";
import { toReaderListContext } from "../lib/readerListContext";
import { useLocale } from "../hooks/useLocale";
import { useReaderContent } from "../hooks/useReaderContent";
import { useReaderKeyboard } from "../hooks/useReaderKeyboard";
import { useReaderNavigation } from "../hooks/useReaderNavigation";
import { useReaderNeighbors } from "../hooks/useReaderNeighbors";
import { useTranslation } from "react-i18next";

// Words writes HTML directly, so article links need the same tab policy as the bookmark card.
const openInNewTab = (html: string): string => html.replace("<a ", '<a rel="noopener noreferrer" target="_blank" ');
// Words names its HTML hooks after tag names, so the one-letter key is part of its API.
const markdownComponents = {
    // oxlint-disable-next-line id-length
    a: openInNewTab
} as const;

const panePosition: Record<NeighborDirection, string> = {
    next: "left-[calc(100%+1.5ic)]",
    prev: "right-[calc(100%+1.5ic)]"
};

interface ReaderArticleProps {
    bookmark: ReaderContent;
    // Only the page's own article takes focus; a neighbor pane carries no heading ref.
    headingRef?: React.Ref<HTMLHeadingElement>;
    showRelated?: boolean;
}

const ReaderArticle = ({ bookmark, headingRef, showRelated = false }: ReaderArticleProps): ReactNode => {
    const { locale } = useLocale();
    const { t: translate } = useTranslation();

    const fallbackContent = bookmark.description ? (
        <p className="wrap-anywhere">{bookmark.description}</p>
    ) : (
        <p className="text-muted-foreground">{translate("reader.noContent")}</p>
    );

    return (
        <article className="mx-auto max-w-3xl space-y-6">
            <div className="space-y-3">
                {/* Desktop puts the original-link button above the title; mobile uses the header icon. */}
                <div className="hidden justify-end md:flex">
                    <a className={buttonVariants()} href={bookmark.url} rel="noopener noreferrer" target="_blank">
                        <ExternalLinkIcon aria-hidden="true" />
                        {translate("bookmark.actionOpenOriginal")}
                        <span className="sr-only">{translate("common.opensInNewTab")}</span>
                    </a>
                </div>

                <h1 className="text-2xl font-semibold wrap-anywhere" ref={headingRef} tabIndex={-1}>
                    {bookmark.title}
                </h1>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    {bookmark.publishedAt ? (
                        <span>
                            {translate("reader.publishedAt", {
                                date: formatPublishedAt(locale, bookmark.publishedAt, translate("common.unknownDate"))
                            })}
                        </span>
                    ) : null}
                    <span>
                        {translate("reader.addedAt", {
                            date: formatDateTime(locale, bookmark.addedAt, translate("common.unknownDate"))
                        })}
                    </span>
                </div>
            </div>

            <ReaderTags tags={bookmark.tags} />

            {bookmark.content ? (
                <Markdown components={markdownComponents} mode="static">
                    {bookmark.content}
                </Markdown>
            ) : (
                fallbackContent
            )}

            {showRelated && <ReaderRelatedArticles bookmarkId={bookmark.id} />}
        </article>
    );
};

interface ReaderNeighborPaneProps {
    content: ReaderContent | null | undefined;
    direction: NeighborDirection;
    paneRef: React.Ref<HTMLDivElement>;
}

const ReaderNeighborPane = ({ content, direction, paneRef }: ReaderNeighborPaneProps): ReactNode => (
    // The pane is a visual preview during the drag only: hidden from interaction and assistive
    // tech, it becomes the real article once the route catches up.
    <div
        aria-hidden="true"
        className={`absolute inset-y-0 w-full overflow-hidden bg-background pt-4 [transform:translateX(var(--reader-slide,0px))] md:pt-6 ${panePosition[direction]}`}
        inert
        ref={paneRef}
    >
        {content ? (
            <ReaderArticle bookmark={content} />
        ) : (
            <div className="mx-auto max-w-3xl space-y-6">
                <Skeleton className="h-8 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-64 w-full" />
            </div>
        )}
    </div>
);

const ReaderPage = (): ReactNode => {
    const { bookmarkId } = useParams({ from: "/reader/$bookmarkId" });
    const listSearch = useSearch({ from: "/reader/$bookmarkId" });
    const bookmark = useReaderContent(bookmarkId);
    const { t: translate } = useTranslation();

    const context = useMemo(() => toReaderListContext(listSearch), [listSearch]);
    const { close, open } = useReaderNavigation(context);
    const neighbors = useReaderNeighbors(bookmarkId, context);
    const nextContent = useReaderContent(neighbors.next);
    const prevContent = useReaderContent(neighbors.prev);

    const gestures = useReaderGestures({
        hasNext: neighbors.next !== null,
        hasPrev: neighbors.prev !== null,
        onClose: close,
        onNext: (): void => {
            open(neighbors.next);
        },
        onPrev: (): void => {
            open(neighbors.prev);
        }
    });

    const headingRef = useRef<HTMLHeadingElement>(null);
    const previousId = useRef(bookmarkId);

    useEffect(() => {
        // A reader navigation swaps the whole article; moving focus to the new title keeps
        // screen readers on the article that just arrived.
        if (previousId.current === bookmarkId) {
            return;
        }

        previousId.current = bookmarkId;
        gestures.reset();
        headingRef.current?.focus({ preventScroll: true });
    }, [bookmarkId, gestures]);

    useReaderKeyboard({
        close,
        next: neighbors.next,
        open,
        prev: neighbors.prev
    });

    if (!bookmark) {
        return <p className="text-muted-foreground">{translate("reader.notFound")}</p>;
    }

    return (
        // data-swipe-zone keeps the empty-space menu swipe from fighting the article gestures.
        <div
            className="relative -mt-4 touch-pan-y overflow-x-clip [-webkit-touch-callout:none] max-md:select-none md:-mt-6"
            data-reader-gesture=""
            data-swipe-zone="true"
            ref={gestures.containerRef}
        >
            {gestures.pullingDown && <ReaderListPreview context={context} />}
            <div className="relative bg-background pt-4 md:pt-6" ref={gestures.currentRef}>
                <ReaderArticle bookmark={bookmark} headingRef={headingRef} showRelated />
            </div>

            {gestures.paneDirection === "next" && neighbors.next && (
                <ReaderNeighborPane content={nextContent} direction="next" paneRef={gestures.paneRef} />
            )}
            {gestures.paneDirection === "prev" && neighbors.prev && (
                <ReaderNeighborPane content={prevContent} direction="prev" paneRef={gestures.paneRef} />
            )}
        </div>
    );
};

export { ReaderPage };
