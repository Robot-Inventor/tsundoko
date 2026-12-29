import { ArchiveIcon, ArchiveRestoreIcon, PencilIcon, Trash2Icon } from "lucide-react";
import type { SwipeTarget } from "../lib/swipeActions";

const swipeRevealStyles: Record<SwipeTarget, { backgroundClass: string; icon: typeof ArchiveIcon }> = {
    archive: {
        backgroundClass: "bg-green-600",
        icon: ArchiveIcon
    },
    delete: {
        backgroundClass: "bg-destructive",
        icon: Trash2Icon
    },
    edit: {
        backgroundClass: "bg-blue-600",
        icon: PencilIcon
    },
    unarchive: {
        backgroundClass: "bg-green-600",
        icon: ArchiveRestoreIcon
    }
};

export { swipeRevealStyles };
