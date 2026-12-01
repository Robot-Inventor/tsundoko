import type { SavedBookmark } from "../lib/bookmark";
import { loadRelatedBookmarks } from "../lib/readerRelated";
import { queryKeys } from "../lib/queryKeys";
import { useQuery } from "@tanstack/react-query";

const useRelatedBookmarks = (id: string): SavedBookmark[] | undefined =>
    useQuery({
        queryFn: () => loadRelatedBookmarks(id),
        queryKey: queryKeys.relatedBookmarkList(id)
    }).data;

export { useRelatedBookmarks };
