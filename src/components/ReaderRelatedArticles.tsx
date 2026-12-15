import { BookmarkSite, BookmarkThumbnail } from "./BookmarkImages";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { SavedBookmark } from "../lib/bookmark";
import { bookmarkClient } from "../lib/bookmarkClient";
import { idParam } from "../lib/authFetch";
import { queryKeys } from "../lib/queryKeys";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

const thumbnailClass = "h-full aspect-video shrink-0 rounded-sm bg-muted object-cover";

interface RelatedArticleRowProps {
    bookmark: SavedBookmark;
}

const RelatedArticleRow = ({ bookmark }: RelatedArticleRowProps): ReactNode => {
    const { t: translate } = useTranslation();

    return (
        <li className="relative flex h-[76px] gap-3 rounded-md py-2 transition-colors hover:bg-muted/50">
            <BookmarkThumbnail bookmark={bookmark} className={thumbnailClass} compact />

            <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                <h3 className="text-sm leading-tight font-semibold">
                    <Link
                        className="rounded-sm after:absolute after:inset-0 after:content-[''] focus-visible:focus-outline"
                        params={{ bookmarkId: bookmark.id }}
                        search
                        state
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
    );
};

const ReaderRelatedArticles = ({ bookmarkId }: { bookmarkId: string }): ReactNode => {
    const related = useQuery({
        queryFn: async (): Promise<SavedBookmark[]> => {
            const response = await bookmarkClient.api.bookmarks[":id"].related.$get(idParam(bookmarkId));

            return response.ok ? response.json() : [];
        },
        queryKey: queryKeys.relatedBookmarkList(bookmarkId)
    }).data;

    const { t: translate } = useTranslation();

    if (!related?.length) {
        return null;
    }

    return (
        <section className="space-y-3">
            <h2 className="text-lg font-semibold">{translate("reader.relatedTitle")}</h2>
            <ul className="space-y-1">
                {related.map((bookmark) => (
                    <RelatedArticleRow bookmark={bookmark} key={bookmark.id} />
                ))}
            </ul>
        </section>
    );
};

export { ReaderRelatedArticles };
