import { type ReactNode, useLayoutEffect, useRef } from "react";
import { BookmarkList } from "./BookmarkList";
import type { ReaderListContext } from "../lib/readerListContext";
import { defaultSortBy } from "../lib/bookmarkSort";
import { useAccountContext } from "../hooks/useAccount";
import { useBookmarkList } from "../hooks/useBookmarkList";
import { useLocation } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

const listTop = 0;

const ReaderListPreview = ({ context }: { context: ReaderListContext }): ReactNode => {
    const { account, failed } = useAccountContext();
    const { t: translate } = useTranslation();
    const scrollY = useLocation({ select: (location) => location.state.readerSourceGridOffset ?? listTop });
    const previewRef = useRef<HTMLDivElement>(null);
    const archived = context.scope === "archived";
    const savedSort = archived ? account?.sortByArchived : account?.sortByActive;
    const sortBy = savedSort ?? (failed ? defaultSortBy : null);
    const list = useBookmarkList({ ...context, sortBy });

    useLayoutEffect(() => {
        const preview = previewRef.current;

        if (!preview) {
            return;
        }

        const grid = preview.querySelector("ul");
        const content = preview.firstElementChild;

        if (!(grid && content instanceof HTMLElement)) {
            return;
        }

        const { bottom: headerBottom = listTop } = document.querySelector("header")?.getBoundingClientRect() ?? {};
        const previewTop = preview.getBoundingClientRect().top;
        const naturalGridTop =
            grid.getBoundingClientRect().top -
            content.getBoundingClientRect().top -
            (Number.parseFloat(content.style.paddingTop) || listTop);

        const target = scrollY + naturalGridTop + previewTop - headerBottom;
        content.style.paddingTop = `${String(Math.max(listTop, -target))}px`;

        const canLoadMore = list.hasNextPage && !list.isFetchingNextPage && !list.isFetchNextPageError;

        if (target > preview.scrollHeight - preview.clientHeight && canLoadMore) {
            list.loadMore();
        }

        preview.scrollTo({ behavior: "instant", top: Math.max(listTop, target) });
    }, [list, scrollY]);

    return (
        <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[calc(100dvh_-_3.5rem_-_env(safe-area-inset-top))] overflow-hidden [clip-path:inset(0_0_max(0px,calc(100%_-_var(--reader-pull,0px)))_0)] transition-[clip-path] duration-(--reader-reveal-duration) ease-out"
            inert
            ref={previewRef}
        >
            <div className="flow-root pb-[calc(1rem_+_env(safe-area-inset-bottom))] md:pb-6">
                <BookmarkList
                    archived={archived}
                    autoLoad={false}
                    bookmarks={list.bookmarks}
                    emptyMessage={translate(archived ? "bookmark.emptyArchive" : "bookmark.emptyHome")}
                    hasNextPage={list.hasNextPage}
                    isFetchNextPageError={list.isFetchNextPageError}
                    isFetchingNextPage={list.isFetchingNextPage}
                    listLabel={translate(archived ? "bookmark.listArchive" : "bookmark.listHome")}
                    loadState={list.loadState}
                    onLoadMore={list.loadMore}
                    onRetry={list.retry}
                    query={context.query}
                    sortBy={sortBy}
                />
            </div>
        </div>
    );
};

export { ReaderListPreview };
