import { useBookmarkList, useBookmarkSort } from "../hooks/useBookmarkList";
import { useNavigate, useParams } from "@tanstack/react-router";
import { AddBookmarkDialog } from "./AddBookmarkDialog";
import { BookmarkList } from "./BookmarkList";
import { BookmarkSortMenu } from "./BookmarkSortMenu";
import type { ReactNode } from "react";
import { useSearchContext } from "../hooks/useSearch";
import { useTranslation } from "react-i18next";

interface BookmarkListPageProps {
    archived?: boolean;
    tag?: string;
}

const BookmarkListPage = ({ archived = false, tag }: BookmarkListPageProps): ReactNode => {
    const search = useSearchContext();
    const { t: translate } = useTranslation();
    const navigate = useNavigate();
    const scope = archived ? "archived" : "active";
    const sortBy = useBookmarkSort(scope);
    const list = useBookmarkList({
        onSettled: search.finishLoading,
        onSortStart: search.startListLoading,
        query: search.query,
        scope,
        sortBy,
        tag: tag ?? ""
    });

    const title = tag ?? translate(archived ? "page.archive" : "page.home");
    const emptyMessage =
        typeof tag === "string"
            ? translate("bookmark.emptyTag", { tag })
            : translate(archived ? "bookmark.emptyArchive" : "bookmark.emptyHome");

    const listLabel =
        typeof tag === "string"
            ? translate("bookmark.listTag", { tag })
            : translate(archived ? "bookmark.listArchive" : "bookmark.listHome");

    return (
        <>
            {/* Keep the dialog mounted on mobile for its floating trigger. */}
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-4">
                    <h1 className="hidden text-xl font-semibold md:block">{title}</h1>
                    <AddBookmarkDialog
                        initialTag={tag}
                        onAdd={() => {
                            search.clearSearch();

                            if (archived) {
                                void navigate({ to: "/" });
                            }
                        }}
                    />
                </div>
                {!search.query && <BookmarkSortMenu scope={scope} />}
            </div>
            <BookmarkList
                archived={archived}
                emptyMessage={emptyMessage}
                listLabel={listLabel}
                query={search.query}
                sortBy={sortBy}
                {...list}
            />
        </>
    );
};

const HomePage = (): ReactNode => <BookmarkListPage />;

const ArchivePage = (): ReactNode => <BookmarkListPage archived />;

const TagPage = (): ReactNode => {
    const { tag } = useParams({ from: "/tags/$tag" });

    return <BookmarkListPage tag={tag} />;
};

export { ArchivePage, HomePage, TagPage };
