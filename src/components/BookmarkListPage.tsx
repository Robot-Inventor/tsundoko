import { useBookmarkList, useBookmarkSort } from "../hooks/useBookmarkList";
import { useNavigate, useParams } from "@tanstack/react-router";
import { AddBookmarkDialog } from "./AddBookmarkDialog";
import { BookmarkList } from "./BookmarkList";
import { BookmarkListControls } from "./BookmarkListControls";
import { PullToRefresh } from "./PullToRefresh";
import type { ReactNode } from "react";
import { readingTimeFilters } from "../lib/bookmark";
import { useSearchContext } from "../hooks/useSearch";
import { useTranslation } from "react-i18next";

const BookmarkListPage = ({ archived = false, tag }: { archived?: boolean; tag?: string }): ReactNode => {
    const search = useSearchContext();
    const { t: translate } = useTranslation();
    const navigate = useNavigate();
    const scope = archived ? "archived" : "active";
    const sortBy = useBookmarkSort(scope);
    const list = useBookmarkList({
        onSettled: search.finishLoading,
        onSortStart: search.startListLoading,
        query: search.query,
        readingTime: search.readingTime,
        scope,
        sortBy,
        tag: tag ?? ""
    });

    const changeReadingTime = (value: string): void => {
        const next = readingTimeFilters.find((candidate) => candidate === value) ?? "";

        if (next === (search.readingTime ?? "")) return;

        void navigate({
            search: next
                ? {
                      readingTime: next
                  }
                : {},
            to: "."
        });
    };

    const refresh = (): void => {
        search.startListLoading();
        list.refresh();
    };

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
        <PullToRefresh disabled={sortBy === null || list.refreshing} onRefresh={refresh}>
            <div className={search.query ? "" : "max-md:-mt-4"}>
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
                    {!search.query && (
                        <BookmarkListControls
                            onChangeReadingTime={changeReadingTime}
                            readingTime={search.readingTime ?? ""}
                            scope={scope}
                        />
                    )}
                </div>
                <BookmarkList
                    archived={archived}
                    emptyMessage={emptyMessage}
                    listLabel={listLabel}
                    query={search.query}
                    sortBy={sortBy}
                    {...list}
                />
            </div>
        </PullToRefresh>
    );
};

const HomePage = (): ReactNode => <BookmarkListPage />;

const ArchivePage = (): ReactNode => <BookmarkListPage archived />;

const TagPage = (): ReactNode => {
    const { tag } = useParams({ from: "/_app/tags/$tag" });

    return <BookmarkListPage tag={tag} />;
};

export { ArchivePage, HomePage, TagPage };
