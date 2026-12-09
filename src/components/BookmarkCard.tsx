import { Card, CardHeader } from "./ui/Card";
import { cardLayoutClass, contentLayoutClass, headerLayoutClass, thumbnailLayoutClass } from "./bookmarkCardLayout";
import type { Bookmark } from "../lib/bookmark";
import { BookmarkCardMenu } from "./BookmarkCardMenu";
import { BookmarkCardMetadata } from "./BookmarkCardMetadata";
import { BookmarkCardTags } from "./BookmarkCardTags";
import { BookmarkCardTitle } from "./BookmarkCardTitle";
import { BookmarkThumbnail } from "./BookmarkImages";
import type { ReactNode } from "react";
import { isReaderTransitionSource } from "../lib/readerTransition";

const thumbnailClass = "aspect-video h-full w-full bg-muted object-cover";
interface BookmarkCardProps {
    archived: boolean;
    bookmark: Bookmark;
    eager: boolean;
    onEdit: () => void;
    readerMode: boolean;
    showPublishedDate: boolean;
    showReadingTime: boolean;
}

const BookmarkCard = ({
    archived,
    bookmark,
    eager,
    onEdit,
    readerMode,
    showPublishedDate,
    showReadingTime
}: BookmarkCardProps): ReactNode => (
    <Card className={cardLayoutClass} data-reader-card-source={isReaderTransitionSource(bookmark.id) ? "" : null}>
        <div className={thumbnailLayoutClass} data-reader-card-thumb="">
            <BookmarkThumbnail bookmark={bookmark} className={thumbnailClass} eager={eager} />
            <BookmarkCardMenu archived={archived} bookmark={bookmark} onEdit={onEdit} readerMode={readerMode} />
        </div>

        <div className={contentLayoutClass}>
            <CardHeader className={headerLayoutClass}>
                <BookmarkCardTitle archived={archived} bookmark={bookmark} readerMode={readerMode} />
                {bookmark.description && (
                    <p className="hidden wrap-anywhere text-muted-foreground sm:line-clamp-3">{bookmark.description}</p>
                )}
                <BookmarkCardTags tags={bookmark.tags} />
            </CardHeader>

            <BookmarkCardMetadata
                bookmark={bookmark}
                eager={eager}
                showPublishedDate={showPublishedDate}
                showReadingTime={showReadingTime}
            />
        </div>
    </Card>
);

export { BookmarkCard };
