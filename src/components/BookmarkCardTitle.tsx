import { useNavigate, useRouter } from "@tanstack/react-router";
import type { Bookmark } from "../lib/bookmark";
import type { ReactNode } from "react";
import { getTagParam } from "../lib/search";
import { markReaderTransitionSource } from "../lib/readerGestures";
import { preloadBookmarkReaderImages } from "../lib/readerImages";
import { serializeReaderListContext } from "../lib/readerData";
import { useQueryClient } from "@tanstack/react-query";
import { useSearchContext } from "../hooks/useSearch";
import { useTranslation } from "react-i18next";

const primaryMouseButton = 0;

interface BookmarkCardTitleProps {
    archived: boolean;
    bookmark: Bookmark;
    readerMode: boolean;
}

const BookmarkCardTitle = ({ archived, bookmark, readerMode }: BookmarkCardTitleProps): ReactNode => {
    const navigate = useNavigate();
    const router = useRouter();
    const queryClient = useQueryClient();
    const { query, readingTime } = useSearchContext();
    const { t: translate } = useTranslation();

    const preloadReaderImages = (): void => {
        if (readerMode) {
            void preloadBookmarkReaderImages(queryClient, bookmark.id);
        }
    };

    return (
        <h2 className="font-heading text-base leading-snug font-semibold">
            <a
                className="block rounded-sm after:absolute after:inset-0 after:content-[''] focus-visible:focus-outline"
                href={bookmark.url}
                onFocus={preloadReaderImages}
                onMouseEnter={preloadReaderImages}
                onTouchStart={preloadReaderImages}
                onClick={(event) => {
                    const isPlainClick =
                        event.button === primaryMouseButton &&
                        !event.ctrlKey &&
                        !event.metaKey &&
                        !event.shiftKey &&
                        !event.altKey;

                    if (!readerMode || !isPlainClick) return;

                    event.preventDefault();
                    document.querySelectorAll("[data-reader-card-source]").forEach((named) => {
                        named.removeAttribute("data-reader-card-source");
                    });

                    event.currentTarget.closest("[data-slot='card']")?.setAttribute("data-reader-card-source", "");
                    markReaderTransitionSource(bookmark.id);
                    const source = router.state.location;
                    const grid = event.currentTarget.closest("ul");
                    const header = document.querySelector("header");
                    const gridOffset =
                        grid && header
                            ? header.getBoundingClientRect().bottom - grid.getBoundingClientRect().top
                            : window.scrollY;

                    void navigate({
                        params: {
                            bookmarkId: bookmark.id
                        },
                        search: serializeReaderListContext({
                            query,
                            readingTime,
                            scope: archived ? "archived" : "active",
                            tag: getTagParam(source.pathname) ?? ""
                        }),
                        state: {
                            readerSourceGridOffset: gridOffset,
                            readerSourceScrollKey: router.options.getScrollRestorationKey?.(source) ?? source.href,
                            readerSourceScrollY: window.scrollY
                        },
                        to: "/reader/$bookmarkId"
                    });
                }}
                rel="noopener noreferrer"
                target="_blank"
            >
                <span className="line-clamp-3 wrap-anywhere sm:line-clamp-2">{bookmark.title}</span>
                <span className="sr-only">
                    {translate(readerMode ? "bookmark.opensInReader" : "common.opensInNewTab")}
                </span>
            </a>
        </h2>
    );
};

export { BookmarkCardTitle };
