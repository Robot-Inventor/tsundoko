import "@pierre/words/styles.css";
import { formatDateTime, formatPublishedAt } from "../lib/dateFormat";
import { ExternalLinkIcon } from "lucide-react";
import { Markdown } from "@pierre/words/react";
import type { ReactNode } from "react";
import { ReaderRelatedArticles } from "./ReaderRelatedArticles";
import { ReaderTags } from "./ReaderTags";
import { buttonVariants } from "./ui/button";
import { useLocale } from "../hooks/useLocale";
import { useParams } from "@tanstack/react-router";
import { useReaderContent } from "../hooks/useReaderContent";
// oxlint-disable-next-line import/max-dependencies
import { useTranslation } from "react-i18next";

// Words writes HTML directly, so article links need the same tab policy as the bookmark card.
const openInNewTab = (html: string): string => html.replace("<a ", '<a rel="noopener noreferrer" target="_blank" ');
// Words names its HTML hooks after tag names, so the one-letter key is part of its API.
const markdownComponents = {
    // oxlint-disable-next-line id-length
    a: openInNewTab
} as const;

const ReaderPage = (): ReactNode => {
    const { bookmarkId } = useParams({ from: "/reader/$bookmarkId" });
    const bookmark = useReaderContent(bookmarkId);
    const { locale } = useLocale();
    const { t: translate } = useTranslation();

    if (!bookmark) {
        return <p className="text-muted-foreground">{translate("reader.notFound")}</p>;
    }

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

                <h1 className="text-2xl font-semibold wrap-anywhere">{bookmark.title}</h1>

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

            <ReaderRelatedArticles bookmarkId={bookmarkId} />
        </article>
    );
};

export { ReaderPage };
