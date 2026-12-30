import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import type { Bookmark } from "../lib/bookmark";
import { EllipsisVerticalIcon } from "lucide-react";
import type { ReactNode } from "react";
import { getBookmarkCardActions } from "./bookmarkCardActions";
import { useBookmarkActions } from "../hooks/useBookmarkActions";
import { useTranslation } from "react-i18next";

interface BookmarkCardMenuProps {
    archived: boolean;
    bookmark: Bookmark;
    onEdit: () => void;
    readerMode: boolean;
}

const BookmarkCardMenu = ({ archived, bookmark, onEdit, readerMode }: BookmarkCardMenuProps): ReactNode => {
    const { requestAction } = useBookmarkActions();
    const { t: translate } = useTranslation();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                aria-label={translate("common.bookmarkMenuLabel", { title: bookmark.title })}
                className="pointer-events-none absolute left-1.5 top-1.5 z-10 grid size-7 place-items-center rounded-full bg-black/50 text-white opacity-0 transition-[background-color,opacity] hover:bg-black/70 right-auto focus-visible:pointer-events-auto focus-visible:opacity-100 focus-visible:focus-outline aria-expanded:pointer-events-auto aria-expanded:opacity-100 group-hover/card:pointer-events-auto group-hover/card:opacity-100 sm:left-auto sm:right-1.5 [@media(hover:none)]:hidden"
            >
                <EllipsisVerticalIcon aria-hidden="true" className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto whitespace-nowrap">
                {getBookmarkCardActions({
                    archived,
                    bookmark,
                    onAction: requestAction,
                    onEdit,
                    readerMode,
                    translate
                }).map(({ icon: Icon, label, onSelect, variant }) => (
                    <DropdownMenuItem key={label} onClick={onSelect} variant={variant ?? "default"}>
                        <Icon aria-hidden="true" />
                        {label}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
};

export { BookmarkCardMenu };
