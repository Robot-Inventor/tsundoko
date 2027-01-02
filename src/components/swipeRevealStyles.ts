import { ArchiveIcon, ArchiveRestoreIcon, ArrowUpIcon, PencilIcon, Trash2Icon } from "lucide-react";
import type { ReaderSwipeTarget } from "../lib/swipeActions";

const swipeRevealStyles: Record<ReaderSwipeTarget, { backgroundClass: string; icon: typeof ArchiveIcon }> = {
    archive: {
        backgroundClass: "bg-green-600 dark:bg-[color-mix(in_oklch,var(--color-green-700),white_20%)]",
        icon: ArchiveIcon
    },
    close: {
        backgroundClass: "bg-slate-600 dark:bg-[color-mix(in_oklch,var(--color-slate-700),white_20%)]",
        icon: ArrowUpIcon
    },
    delete: {
        backgroundClass: "bg-destructive dark:bg-[color-mix(in_oklch,var(--color-red-700),white_20%)]",
        icon: Trash2Icon
    },
    edit: {
        backgroundClass: "bg-blue-600 dark:bg-[color-mix(in_oklch,var(--color-blue-700),white_20%)]",
        icon: PencilIcon
    },
    unarchive: {
        backgroundClass: "bg-green-600 dark:bg-[color-mix(in_oklch,var(--color-green-700),white_20%)]",
        icon: ArchiveRestoreIcon
    }
};

export { swipeRevealStyles };
