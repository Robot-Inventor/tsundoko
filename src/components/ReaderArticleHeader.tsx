import { formatDateTime, formatPublishedAt } from "../lib/i18n";
import { ExternalLinkIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { ReaderContent } from "../lib/readerData";
import { buttonVariants } from "./ui/button";
import { useLocale } from "../hooks/useLocale";
import { useTranslation } from "react-i18next";

interface ReaderArticleHeaderProps {
    bookmark: ReaderContent;
    headingRef?: React.Ref<HTMLHeadingElement> | undefined;
}

const ReaderArticleHeader = ({ bookmark, headingRef }: ReaderArticleHeaderProps): ReactNode => {
    const { locale, timeZone } = useLocale();
    const { t: translate } = useTranslation();

    return (
        <div className="space-y-3">
            <div className="hidden justify-end md:flex">
                <a className={buttonVariants()} href={bookmark.url} rel="noopener noreferrer" target="_blank">
                    <ExternalLinkIcon aria-hidden="true" />
                    {translate("bookmark.actionOpenOriginal")}
                    <span className="sr-only">{translate("common.opensInNewTab")}</span>
                </a>
            </div>

            {/* The pairing attribute marks only the transition target heading; a neighbor pane's
                copy must never carry it, or two elements share one view-transition-name. */}
            <h1
                className="text-2xl font-semibold wrap-anywhere"
                data-reader-heading={headingRef ? "" : null}
                ref={headingRef}
                tabIndex={-1}
            >
                {bookmark.title}
            </h1>

            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                {bookmark.publishedAt && (
                    <span>
                        {translate("reader.publishedAt", {
                            date: formatPublishedAt(
                                { locale, timeZone },
                                bookmark.publishedAt,
                                translate("common.unknownDate")
                            )
                        })}
                    </span>
                )}
                <span>
                    {translate("reader.addedAt", {
                        date: formatDateTime({ locale, timeZone }, bookmark.addedAt, translate("common.unknownDate"))
                    })}
                </span>
                {bookmark.readingTime !== null && (
                    <span>{translate("reader.readingTime", { minutes: bookmark.readingTime })}</span>
                )}
            </div>
        </div>
    );
};

export { ReaderArticleHeader };
