import { type BookmarkListData, uniqueBookmarks } from "./bookmarkCache";
import { type BookmarkListKeyFilter, idParam, queryKeys } from "./client";
import type { BookmarkPage, SavedBookmark } from "./bookmark";
import { type ListSearch, parseListSearch } from "./search";
import { type QueryClient, type UndefinedInitialDataOptions, queryOptions } from "@tanstack/react-query";
import { bookmarkClient, fetchBookmarks } from "./bookmarkClient";
import { httpStatus } from "./http";

// oxlint-disable id-length -- "q" is the search parameter name defined by the URL.

type ReaderListContext = Omit<BookmarkListKeyFilter, "sortBy">;

interface ReaderListSearch extends ListSearch {
    scope?: "archived";
    tag?: string;
}

interface ReaderListPath {
    params?: { tag: string };
    search: ReaderListSearch;
    to: "/archive" | "/" | "/tags/$tag";
}

const parseReaderListSearch = (search: Record<string, unknown>): ReaderListSearch => {
    const tag = typeof search["tag"] === "string" ? search["tag"].trim() : "";

    return {
        ...parseListSearch(search),
        ...(search["scope"] === "archived" && {
            scope: "archived"
        }),
        ...(tag && {
            tag
        })
    };
};

const toReaderListContext = (search: ReaderListSearch): ReaderListContext => ({
    query: search.q ?? "",
    readingTime: search.readingTime ?? null,
    scope: search.scope ?? "active",
    tag: search.tag ?? ""
});

const listQuery = ({ query, readingTime }: ReaderListContext): ListSearch => ({
    ...(query && {
        q: query
    }),
    ...(readingTime && {
        readingTime
    })
});

const serializeReaderListContext = (context: ReaderListContext): ReaderListSearch => ({
    ...listQuery(context),
    ...(context.scope === "archived" && {
        scope: context.scope
    }),
    ...(context.tag && {
        tag: context.tag
    })
});

const readerListPath = (context: ReaderListContext): ReaderListPath => {
    const search = listQuery(context);

    if (context.tag) {
        return {
            params: {
                tag: context.tag
            },
            search,
            to: "/tags/$tag"
        };
    }

    return {
        search,
        to: context.scope === "archived" ? "/archive" : "/"
    };
};

const maxLookupPages = 5;
const lookupStart = 0;
const pageStep = 1;
const notFound = -1;
const neighborOffset = 1;
const previousOffset = -1;
const lastPageIndex = -1;

interface ReaderNeighborIds {
    next: string | null;
    prev: string | null;
}

type PageFetcher = typeof fetchBookmarks;

const findNeighborIds = (pages: readonly BookmarkPage[], id: string): ReaderNeighborIds => {
    const items = uniqueBookmarks(pages);
    const index = items.findIndex((bookmark) => bookmark.id === id);

    if (index === notFound) {
        return {
            next: null,
            prev: null
        };
    }

    return {
        next: items[index + neighborOffset]?.id ?? null,
        prev: items[index + previousOffset]?.id ?? null
    };
};

const loadReaderNeighbors = async ({
    fetchPage = fetchBookmarks,
    filter,
    id,
    queryClient
}: {
    fetchPage?: PageFetcher;
    filter: BookmarkListKeyFilter;
    id: string;
    queryClient: QueryClient;
}): Promise<ReaderNeighborIds> => {
    const queryKey = queryKeys.bookmarkList(filter);
    const cachedData = queryClient.getQueryData<BookmarkListData>(queryKey);
    const pages = [...(cachedData?.pages ?? [])];
    const pageParams = [...(cachedData?.pageParams ?? [])];
    let ids = findNeighborIds(pages, id);

    for (let fetched = lookupStart; ids.next === null && fetched < maxLookupPages; fetched += pageStep) {
        const cursor = pages.at(lastPageIndex)?.nextCursor ?? null;
        if (cursor === null && pages.length) {
            break;
        }

        // oxlint-disable-next-line no-await-in-loop -- Each page supplies the cursor for the next.
        pages.push(await fetchPage({ ...filter, cursor }));
        pageParams.push(cursor);
        ids = findNeighborIds(pages, id);
    }

    if (
        pages.length !== (cachedData?.pages.length ?? lookupStart) &&
        queryClient.getQueryData<BookmarkListData>(queryKey) === cachedData
    ) {
        queryClient.setQueryData(queryKey, { pageParams, pages });
    }

    return ids;
};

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

export {
    loadReaderContent,
    loadReaderNeighbors,
    parseReaderListSearch,
    type ReaderContent,
    readerContentQuery,
    type ReaderListContext,
    readerListPath,
    type ReaderNeighborIds,
    serializeReaderListContext,
    toReaderListContext
};
