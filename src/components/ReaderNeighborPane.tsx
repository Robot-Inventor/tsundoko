import type { NeighborDirection } from "../hooks/useReaderGestures";
import type { ReactNode } from "react";
import { ReaderArticle } from "./ReaderArticle";
import type { ReaderContent } from "../lib/readerContent";
import { Skeleton } from "./ui/skeleton";

const panePosition: Record<NeighborDirection, string> = {
    next: "left-[calc(100%+1.5ic)]",
    prev: "right-[calc(100%+1.5ic)]"
};

interface ReaderNeighborPaneProps {
    content: ReaderContent | null | undefined;
    direction: NeighborDirection;
    // Keeps the pane tall enough to show the target article from its stored offset: the pane
    // otherwise spans only the current article's height, and a stored offset beyond it (a short
    // current article, a far scroll in the target) would shift the whole pane out of the viewport.
    minHeight: string;
    paneRef: React.Ref<HTMLDivElement>;
}

const ReaderNeighborPane = ({ content, direction, minHeight, paneRef }: ReaderNeighborPaneProps): ReactNode => (
    <div
        aria-hidden="true"
        className={`absolute inset-y-0 w-full overflow-hidden bg-background pt-4 [transform:translateX(var(--reader-slide,0px))_translateY(var(--reader-scroll,0px))] md:pt-6 ${panePosition[direction]}`}
        inert
        ref={paneRef}
        style={{ minHeight }}
    >
        {content ? (
            <ReaderArticle bookmark={content} />
        ) : (
            <div className="mx-auto max-w-3xl space-y-6">
                <Skeleton className="h-8 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-64 w-full" />
            </div>
        )}
    </div>
);

export { ReaderNeighborPane };
