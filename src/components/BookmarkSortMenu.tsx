import { type SortBy, defaultSortBy, sortByValues } from "../lib/bookmarkSort";
import { ArrowDownUp } from "lucide-react";
import type { BookmarkScope } from "../lib/bookmark";
import { RadioMenu } from "./RadioMenu";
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

    const change = (value: string): void => {
        const next = sortByValues.find((candidate) => candidate === value);

        if (!next) {
            return;
        }

        const field = scope === "active" ? "sortByActive" : "sortByArchived";

        void patchAccount.mutateAsync({ [field]: next }).catch(() => {
            notifyError(translate("errors.auth.sortSaveFailed"));
        });
    };

    return (
        <RadioMenu
            groupLabel={translate("bookmark.sortLabel")}
            icon=<ArrowDownUp aria-hidden="true" />
            onChange={change}
            options={sortByValues.map((value) => ({ label: translate(sortLabels[value]), value }))}
            triggerLabel={translate("bookmark.sortButton")}
            value={sortBy}
        />
    );
};

export { BookmarkSortMenu };
