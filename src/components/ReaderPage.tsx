// oxlint-disable import/max-dependencies -- The reader page wires navigation, gestures, and article rendering together.
import "@pierre/words/styles.css";
import { type NeighborDirection, useReaderGestures } from "../hooks/useReaderGestures";
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { XPostEmbed, YouTubeEmbed } from "./ReaderEmbeds";
import { clearReaderScrollOffsets, getReaderScrollOffset, saveReaderScrollOffset } from "../lib/readerScroll";
import { formatDateTime, formatPublishedAt } from "../lib/dateFormat";
import { useParams, useRouter, useSearch } from "@tanstack/react-router";
import { ExternalLinkIcon } from "lucide-react";
import { Markdown } from "@pierre/words/react";
import type { ReaderContent } from "../lib/readerContent";
import { ReaderListPreview } from "./ReaderListPreview";
import { ReaderRelatedArticles } from "./ReaderRelatedArticles";
import { ReaderTags } from "./ReaderTags";
import { Skeleton } from "./ui/skeleton";
import { buttonVariants } from "./ui/button";
import { embedFromUrl } from "../lib/embedUrl";
import { toReaderListContext } from "../lib/readerListContext";
import { useLocale } from "../hooks/useLocale";
import { useReaderContent } from "../hooks/useReaderContent";
import { useReaderKeyboard } from "../hooks/useReaderKeyboard";
import { useReaderNavigation } from "../hooks/useReaderNavigation";
import { useReaderNeighbors } from "../hooks/useReaderNeighbors";
import { useTranslation } from "react-i18next";

const openInNewTab = (html: string): string => html.replace("<a ", '<a rel="noopener noreferrer" target="_blank" ');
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

    const embed = embedFromUrl(bookmark.url);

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
                    {bookmark.publishedAt && (
                        <span>
                            {translate("reader.publishedAt", {
                                date: formatPublishedAt(locale, bookmark.publishedAt, translate("common.unknownDate"))
                            })}
                        </span>
                    )}
                    {bookmark.readingTime !== null && (
                        <span>{translate("reader.readingTime", { minutes: bookmark.readingTime })}</span>
                    )}
                    <span>
                        {translate("reader.addedAt", {
                            date: formatDateTime(locale, bookmark.addedAt, translate("common.unknownDate"))
                        })}
                    </span>
                </div>
            </div>

            <ReaderTags tags={bookmark.tags} />

            {embed?.kind === "xPost" ? (
                <XPostEmbed title={bookmark.title} tweetId={embed.tweetId} />
            ) : (
                <>
                    {embed?.kind === "youtube" && <YouTubeEmbed title={bookmark.title} videoId={embed.videoId} />}
                    {bookmark.content ? (
                        <Markdown components={markdownComponents} mode="static">
                            {bookmark.content}
                        </Markdown>
                    ) : (
                        fallbackContent
                    )}
                </>
            )}

            {showRelated && <ReaderRelatedArticles bookmarkId={bookmark.id} />}
        </article>
    );
};

interface ReaderNeighborPaneProps {
    content: ReaderContent | null | undefined;
    direction: NeighborDirection;
    // Keeps the pane tall enough to show the target article from its stored offset: the pane
    // otherwise spans only the current article's height, and a stored offset beyond it (a short
    // current article, a far scroll in the target) would shift the whole pane out of the viewport.
    minHeight: string;
    paneRef: React.Ref<HTMLDivElement>;
}

const ReaderNeighborPane = ({ content, direction, minHeight, paneRef }: ReaderNeighborPaneProps): ReactNode => (
    <div
        aria-hidden="true"
        className={`absolute inset-y-0 w-full overflow-hidden bg-background pt-4 [transform:translateX(var(--reader-slide,0px))_translateY(var(--reader-scroll,0px))] md:pt-6 ${panePosition[direction]}`}
        inert
        ref={paneRef}
        style={{ minHeight }}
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
    const router = useRouter();

    const gestures = useReaderGestures({
        getNeighborOffset: (direction): number => getReaderScrollOffset(neighbors[direction]),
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

    // Saves the offset when a navigation away starts: once the next article replaces this one in
    // the DOM, the browser clamps scrollY to the shorter document and the true position is
    // unrecoverable. Swipe, keyboard, related-article links, and history pops all pass here.
    useEffect(
        () =>
            router.subscribe("onBeforeLoad", (event) => {
                if (event.fromLocation?.pathname === `/reader/${bookmarkId}`) {
                    saveReaderScrollOffset(bookmarkId, window.scrollY);
                }
            }),
        [bookmarkId, router]
    );

    useLayoutEffect(() => {
        if (previousId.current === bookmarkId) return;

        previousId.current = bookmarkId;
        gestures.reset();
        // On a push the router resets the window scroll after the layout effects; waiting one frame
        // makes the restore the last write, and microtasks always drain before the frame is painted.
        requestAnimationFrame(() => {
            window.scrollTo({ behavior: "instant", top: getReaderScrollOffset(bookmarkId) });
        });

        headingRef.current?.focus({ preventScroll: true });
    }, [bookmarkId, gestures]);

    // Leaving the reader by any route forgets every offset, so reopening always starts at the top.
    useEffect(() => clearReaderScrollOffsets, []);

    useReaderKeyboard({
        close,
        next: neighbors.next,
        open,
        prev: neighbors.prev
    });

    if (!bookmark) return <p className="text-muted-foreground">{translate("reader.notFound")}</p>;

    const pane = gestures.paneDirection;

    return (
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
