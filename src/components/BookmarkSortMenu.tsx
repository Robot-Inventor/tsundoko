import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger
} from "./ui/dropdown-menu";
import { type SortBy, defaultSortBy, sortByValues } from "../lib/bookmarkSort";
import { ArrowDownUp } from "lucide-react";
import type { BookmarkScope } from "../lib/bookmark";
import { Button } from "./ui/button";
import type { ReactNode } from "react";
import { notifyError } from "../lib/appToast";
import { useAccountContext } from "../hooks/useAccount";
import { usePatchAccount } from "../hooks/useAccountMutations";
import { useTranslation } from "react-i18next";

const sortLabels = {
    newest: "bookmark.sortNewest",
    oldest: "bookmark.sortOldest",
    publishedNewest: "bookmark.sortPublishedNewest",
    publishedOldest: "bookmark.sortPublishedOldest",
    readingTimeLongest: "bookmark.sortReadingTimeLongest",
    readingTimeShortest: "bookmark.sortReadingTimeShortest",
    titleAsc: "bookmark.sortTitleAsc",
    titleDesc: "bookmark.sortTitleDesc"
} as const satisfies Record<SortBy, string>;

interface BookmarkSortMenuProps {
    scope: BookmarkScope;
}

const BookmarkSortMenu = ({ scope }: BookmarkSortMenuProps): ReactNode => {
    const { account } = useAccountContext();
    const patchAccount = usePatchAccount();
    const { t: translate } = useTranslation();

    const sortBy =
        scope === "active" ? (account?.sortByActive ?? defaultSortBy) : (account?.sortByArchived ?? defaultSortBy);

    const change = (value: string | null): void => {
        const next = sortByValues.find((candidate) => candidate === value);

        if (!next || next === sortBy) {
            return;
        }

        const field = scope === "active" ? "sortByActive" : "sortByArchived";

        void patchAccount.mutateAsync({ [field]: next }).catch(() => {
            notifyError(translate("errors.auth.sortSaveFailed"));
        });
    };

    return (
        <DropdownMenu>
            {/* The mobile list pulls its top edge up 12px (max-sm:-mt-3), so the button needs at
                least that much bottom margin or the first row would cover its tap area. */}
            <DropdownMenuTrigger render=<Button className="max-md:my-3" size="sm" variant="ghost" />>
                <ArrowDownUp aria-hidden="true" />
                <span>{translate("bookmark.sortButton")}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto min-w-48 whitespace-nowrap">
                <DropdownMenuRadioGroup onValueChange={change} value={sortBy}>
                    {/* GroupLabel needs a RadioGroup parent; outside one Base UI throws. */}
                    <DropdownMenuLabel>{translate("bookmark.sortLabel")}</DropdownMenuLabel>
                    {sortByValues.map((value) => (
                        <DropdownMenuRadioItem closeOnClick key={value} value={value}>
                            {translate(sortLabels[value])}
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
};

export { BookmarkSortMenu };
