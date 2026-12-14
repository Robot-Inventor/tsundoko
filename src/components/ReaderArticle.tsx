import "@pierre/words/styles.css";
import { XPostEmbed, YouTubeEmbed } from "./ReaderEmbeds";
import { readerCodePlugins, useReaderCodeHighlighting, withKnownImageDimensions } from "./readerCodeHighlighting";
import { Markdown } from "@pierre/words/react";
import type { ReactNode } from "react";
import { ReaderArticleHeader } from "./ReaderArticleHeader";
import type { ReaderContent } from "../lib/readerContent";
import { ReaderRelatedArticles } from "./ReaderRelatedArticles";
import { ReaderTags } from "./ReaderTags";
import { embedFromUrl } from "../lib/embedUrl";
import { useTranslation } from "react-i18next";

const openInNewTab = (html: string): string => html.replace("<a ", '<a rel="noopener noreferrer" target="_blank" ');
const markdownComponents = {
    // oxlint-disable-next-line id-length
    a: openInNewTab,
    img: withKnownImageDimensions
} as const;

interface ReaderArticleProps {
    bookmark: ReaderContent;
    headingRef?: React.Ref<HTMLHeadingElement>;
    showRelated?: boolean;
}

const ReaderArticle = ({ bookmark, headingRef, showRelated = false }: ReaderArticleProps): ReactNode => {
    const { t: translate } = useTranslation();
    const embed = embedFromUrl(bookmark.url);
    const articleRef = useReaderCodeHighlighting(bookmark.content);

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
