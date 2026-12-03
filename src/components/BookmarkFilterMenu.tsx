import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger
} from "./ui/dropdown-menu";
import { Button } from "./ui/button";
import { ListFilter } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

interface BookmarkFilterMenuProps {
    onChange: (value: string) => void;
    options: Array<{ label: string; value: string }>;
    value: string;
}

const BookmarkFilterMenu = ({ onChange, options, value }: BookmarkFilterMenuProps): ReactNode => {
    const { t: translate } = useTranslation();

    const change = (next: string | null): void => {
        if (next !== null && next !== value) {
            onChange(next);
        }
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger render=<Button className="max-md:my-3" size="sm" variant="ghost" />>
                <ListFilter aria-hidden="true" />
                <span>{translate("bookmark.filterButton")}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto min-w-48 whitespace-nowrap">
                <DropdownMenuRadioGroup onValueChange={change} value={value}>
                    <DropdownMenuLabel>{translate("bookmark.filterLabel")}</DropdownMenuLabel>
                    {options.map((option) => (
                        <DropdownMenuRadioItem closeOnClick key={option.value} value={option.value}>
                            {option.label}
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
};

export { BookmarkFilterMenu };
