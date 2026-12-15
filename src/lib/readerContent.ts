import { type UndefinedInitialDataOptions, queryOptions } from "@tanstack/react-query";
import type { SavedBookmark } from "./bookmark";
import { bookmarkClient } from "./bookmarkClient";
import { httpStatus } from "./httpStatus";
import { idParam } from "./authFetch";
import { queryKeys } from "./queryKeys";

type ReaderContent = SavedBookmark & { content: string | null };

type ReaderContentQueryOptions = UndefinedInitialDataOptions<
    ReaderContent | null,
    Error,
    ReaderContent | null,
    readonly ["bookmarks", "content", string]
>;

const loadReaderContent = async (id: string): Promise<ReaderContent | null> => {
    const response = await bookmarkClient.api.bookmarks[":id"].content.$get(idParam(id));

    if (response.status === httpStatus.notFound) {
        return null;
    }

    if (!response.ok) {
        throw new Error("Could not load reader content.");
    }

    return response.json();
};

const readerContentQuery = (id: string): ReaderContentQueryOptions =>
    queryOptions({
        queryFn: () => loadReaderContent(id),
        queryKey: queryKeys.bookmarkContent(id),
        staleTime: "static"
    });

export { type ReaderContent, loadReaderContent, readerContentQuery };
