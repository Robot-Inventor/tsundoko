import { type BookmarkScope, readingTimeFilters } from "../lib/bookmark";
import { BookmarkFilterMenu } from "./BookmarkFilterMenu";
import { BookmarkSortMenu } from "./BookmarkSortMenu";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

const readingTimeLabelKeys = {
    "": "bookmark.filterReadingTimeAll",
    long: "bookmark.filterReadingTimeLong",
    medium: "bookmark.filterReadingTimeMedium",
    short: "bookmark.filterReadingTimeShort"
} as const;

interface BookmarkListControlsProps {
    onChangeReadingTime?: (value: string) => void;
    readingTime: string;
    scope: BookmarkScope;
}

const BookmarkListControls = ({ onChangeReadingTime, readingTime, scope }: BookmarkListControlsProps): ReactNode => {
    const { t: translate } = useTranslation();

    return (
        <div className="flex items-center gap-1">
            <BookmarkSortMenu scope={scope} />
            <BookmarkFilterMenu
                onChange={onChangeReadingTime}
                options={readingTimeFilters.map((value) => ({
                    label: translate(readingTimeLabelKeys[value]),
                    value
                }))}
                value={readingTime}
            />
        </div>
    );
};

export { BookmarkListControls };
