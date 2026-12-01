import { Progress } from "./ui/progress";
import type { ReactNode } from "react";
import { cn } from "../lib/utils";
import { useTranslation } from "react-i18next";

interface SearchProgressProps {
    loading: boolean;
    searching: boolean;
}

const SearchProgress = ({ loading, searching }: SearchProgressProps): ReactNode => {
    const { t: translate } = useTranslation();
    const visible = loading || searching;
    const label = translate(searching ? "common.searching" : "common.loading");

    return (
        <Progress
            aria-hidden={!visible}
            aria-label={label}
            aria-valuetext={label}
            className={cn(
                "pointer-events-none absolute inset-x-0 top-full transition-opacity duration-150 motion-reduce:transition-none",
                visible ? "opacity-100" : "opacity-0 [&_[data-slot=progress-indicator]]:[animation-play-state:paused]",
                "[&_[data-slot=progress-track]]:h-0.5 [&_[data-slot=progress-track]]:rounded-none [&_[data-slot=progress-track]]:bg-primary/15",
                "[&_[data-slot=progress-indicator]]:animate-search-progress [&_[data-slot=progress-indicator]]:w-1/3 [&_[data-slot=progress-indicator]]:bg-primary [&_[data-slot=progress-indicator]]:transition-none",
                "motion-reduce:[&_[data-slot=progress-indicator]]:animate-none"
            )}
            inert={!visible}
            value={null}
        />
    );
};

export { SearchProgress };
