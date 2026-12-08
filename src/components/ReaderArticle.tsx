import "@pierre/words/styles.css";
import { XPostEmbed, YouTubeEmbed } from "./ReaderEmbeds";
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
    a: openInNewTab
} as const;

interface ReaderArticleProps {
    bookmark: ReaderContent;
    headingRef?: React.Ref<HTMLHeadingElement>;
    showRelated?: boolean;
}

const ReaderArticle = ({ bookmark, headingRef, showRelated = false }: ReaderArticleProps): ReactNode => {
    const { t: translate } = useTranslation();

    const fallbackContent = bookmark.description ? (
        <p className="wrap-anywhere">{bookmark.description}</p>
    ) : (
        <p className="text-muted-foreground">{translate("reader.noContent")}</p>
    );

    const embed = embedFromUrl(bookmark.url);

    return (
        <article className="mx-auto max-w-3xl space-y-6">
            <ReaderArticleHeader bookmark={bookmark} headingRef={headingRef} />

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

export { ReaderArticle };
