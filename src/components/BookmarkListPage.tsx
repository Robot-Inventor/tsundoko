import { useBookmarkList, useBookmarkSort } from "../hooks/useBookmarkList";
import { useNavigate, useParams } from "@tanstack/react-router";
import { AddBookmarkDialog } from "./AddBookmarkDialog";
import { BookmarkList } from "./BookmarkList";
import { BookmarkSortMenu } from "./BookmarkSortMenu";
import { ListFilter } from "lucide-react";
import { RadioMenu } from "./RadioMenu";
import type { ReactNode } from "react";
import { useSearchContext } from "../hooks/useSearch";
import { useTranslation } from "react-i18next";

const readingTimeFilters = ["", "short", "medium", "long"] as const;

const readingTimeLabelKeys = {
    "": "bookmark.filterReadingTimeAll",
    long: "bookmark.filterReadingTimeLong",
    medium: "bookmark.filterReadingTimeMedium",
    short: "bookmark.filterReadingTimeShort"
} as const;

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
        readingTime: search.readingTime,
        scope,
        sortBy,
        tag: tag ?? ""
    });

    const readingTimeOptions = readingTimeFilters.map((value) => ({
        label: translate(readingTimeLabelKeys[value]),
        value
    }));

    const changeReadingTime = (value: string): void => {
        const next = readingTimeFilters.find((candidate) => candidate === value) ?? "";

        if (next === (search.readingTime ?? "")) {
            return;
        }

        void navigate({
            search: next
                ? {
                      readingTime: next
                  }
                : {},
            to: "."
        });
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
                    <div className="flex items-center gap-1">
                        <BookmarkSortMenu scope={scope} />
                        <RadioMenu
                            groupLabel={translate("bookmark.filterLabel")}
                            icon=<ListFilter aria-hidden="true" />
                            onChange={changeReadingTime}
                            options={readingTimeOptions}
                            triggerLabel={translate("bookmark.filterButton")}
                            value={search.readingTime ?? ""}
                        />
                    </div>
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
    );
};

const HomePage = (): ReactNode => <BookmarkListPage />;

const ArchivePage = (): ReactNode => <BookmarkListPage archived />;

const TagPage = (): ReactNode => {
    const { tag } = useParams({ from: "/app/tags/$tag" });

    return <BookmarkListPage tag={tag} />;
};

export { ArchivePage, HomePage, TagPage };
