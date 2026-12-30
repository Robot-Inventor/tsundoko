import { ListFilter } from "lucide-react";
import { RadioMenu } from "./RadioMenu";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

interface BookmarkFilterMenuProps {
    onChange?: ((value: string) => void) | undefined;
    options: Array<{ label: string; value: string }>;
    value: string;
}

const BookmarkFilterMenu = ({ onChange, options, value }: BookmarkFilterMenuProps): ReactNode => {
    const { t: translate } = useTranslation();

    return (
        <RadioMenu
            groupLabel={translate("bookmark.filterLabel")}
            icon=<ListFilter aria-hidden="true" />
            onChange={onChange}
            options={options}
            triggerLabel={translate("bookmark.filterButton")}
            value={value}
        />
    );
};

export { BookmarkFilterMenu };
