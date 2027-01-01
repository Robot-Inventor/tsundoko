import { BookmarkSite, BookmarkThumbnail } from "./BookmarkImages";
import { isPlainClick, isReaderTransitionSource, markReaderTransitionSourceElement } from "../lib/readerGestures";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { relatedBookmarksQuery } from "../lib/queries";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

const ReaderRelatedArticles = ({ bookmarkId }: { bookmarkId: string }): ReactNode => {
    const related = useQuery(relatedBookmarksQuery(bookmarkId)).data;

    const { t: translate } = useTranslation();

    if (!related?.length) return null;

    return (
        <section className="space-y-3">
            <h2 className="text-lg font-semibold">{translate("reader.relatedTitle")}</h2>
            <ul className="space-y-1">
                {related.map((bookmark) => (
                    <li
                        className="relative flex h-[76px] gap-3 rounded-md py-2 transition-colors hover:bg-muted/50"
                        data-reader-card-source={isReaderTransitionSource(bookmark.id) ? "" : null}
                        key={bookmark.id}
                    >
                        <div className="h-full shrink-0" data-reader-card-thumb="">
                            <BookmarkThumbnail
                                bookmark={bookmark}
                                className="h-full aspect-video rounded-sm bg-muted object-cover"
                                compact
                            />
                        </div>

                        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                            <h3 className="text-sm leading-tight font-semibold">
                                <Link
                                    className="rounded-sm after:absolute after:inset-0 after:content-[''] focus-visible:focus-outline"
                                    onClick={(event) => {
                                        if (!isPlainClick(event)) return;

                                        markReaderTransitionSourceElement(
                                            bookmark.id,
                                            event.currentTarget.closest("li")
                                        );
                                    }}
                                    params={{ bookmarkId: bookmark.id }}
                                    search
                                    state={(current) => ({
                                        ...current,
                                        readerRelatedOrigin: bookmarkId
                                    })}
                                    to="/reader/$bookmarkId"
                                >
                                    <span className="line-clamp-2 wrap-anywhere">{bookmark.title}</span>
                                    <span className="sr-only">{translate("bookmark.opensInReader")}</span>
                                </Link>
                            </h3>
                            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <BookmarkSite bookmark={bookmark} compact />
                            </p>
                        </div>
                    </li>
                ))}
            </ul>
        </section>
    );
};

export { ReaderRelatedArticles };
