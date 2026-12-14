import "@pierre/words/styles.css";
import { type ReactNode, useLayoutEffect, useMemo } from "react";
import { XPostEmbed, YouTubeEmbed } from "./ReaderEmbeds";
import {
    readerCodePlugins,
    resolveRelativeUrls,
    useReaderCodeHighlighting,
    withKnownImageDimensions
} from "./readerCodeHighlighting";
import { Markdown } from "@pierre/words/react";
import { ReaderArticleHeader } from "./ReaderArticleHeader";
import type { ReaderContent } from "../lib/readerContent";
import { ReaderRelatedArticles } from "./ReaderRelatedArticles";
import { ReaderTags } from "./ReaderTags";
import { embedFromUrl } from "../lib/embedUrl";
import { useTranslation } from "react-i18next";

const openInNewTab = (html: string): string => html.replace("<a ", '<a rel="noopener noreferrer" target="_blank" ');

interface ReaderArticleProps {
    bookmark: ReaderContent;
    headingRef?: React.Ref<HTMLHeadingElement>;
    showRelated?: boolean;
}

const ReaderArticle = ({ bookmark, headingRef, showRelated = false }: ReaderArticleProps): ReactNode => {
    const { t: translate } = useTranslation();
    const embed = embedFromUrl(bookmark.url);
    const articleRef = useReaderCodeHighlighting(bookmark.content);

    // Some sources block cross-origin image loads (e.g. Cross-Origin-Resource-Policy);
    // hiding failed images keeps their alt text from expanding into the layout late.
    useLayoutEffect(() => {
        const article = articleRef.current;

        if (!article) {
            return;
        }

        const hideBrokenImage = (target: EventTarget | null): void => {
            if (target instanceof HTMLImageElement) {
                target.style.setProperty("display", "none");
            }
        };

        const onError = (event: ErrorEvent): void => {
            hideBrokenImage(event.target);
        };

        article.addEventListener("error", onError, true);

        for (const image of article.querySelectorAll("img")) {
            if (image.complete && !image.naturalWidth) {
                hideBrokenImage(image);
            }
        }

        return (): void => {
            article.removeEventListener("error", onError, true);
        };
    }, [articleRef, bookmark.content]);

    const markdownComponents = useMemo(
        () =>
            ({
                // oxlint-disable-next-line id-length
                a: (html: string): string => openInNewTab(resolveRelativeUrls(html, bookmark.url)),
                img: (html: string): string => withKnownImageDimensions(html, bookmark.url)
            }) as const,
        [bookmark.url]
    );

    const fallbackContent = bookmark.description ? (
        <p className="wrap-anywhere">{bookmark.description}</p>
    ) : (
        <p className="text-muted-foreground">{translate("reader.noContent")}</p>
    );

    return (
        <article className="mx-auto max-w-3xl space-y-6" ref={articleRef}>
            <ReaderArticleHeader bookmark={bookmark} headingRef={headingRef} />

            <ReaderTags tags={bookmark.tags} />

            {embed?.kind === "xPost" && !bookmark.content ? (
                <XPostEmbed title={bookmark.title} tweetId={embed.tweetId} />
            ) : (
                <>
                    {embed?.kind === "youtube" && <YouTubeEmbed title={bookmark.title} videoId={embed.videoId} />}
                    {bookmark.content ? (
                        <Markdown
                            className="reader-markdown"
                            components={markdownComponents}
                            mode="static"
                            plugins={readerCodePlugins}
                        >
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

export { ReaderArticle };
