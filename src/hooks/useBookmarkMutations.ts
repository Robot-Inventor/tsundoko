import {
    type AddBookmarkResult,
    type UpdateBookmarkInput,
    type UpdateBookmarkResult,
    requestBookmark,
    requestBookmarkUpdate
} from "../lib/bookmarkClient";
import { type BookmarkListData, insertBookmarkIntoPages } from "../lib/bookmarkListCache";
import { parseBookmarkListFilter, queryKeys } from "../lib/queryKeys";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AsyncMutation } from "../lib/mutationTypes";
import { tagNameKey } from "../lib/tags";

interface AddBookmarkInput {
    tags: string[];
    url: URL;
}

const useAddBookmark = (): AsyncMutation<AddBookmarkResult, AddBookmarkInput> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ tags, url }: AddBookmarkInput): Promise<AddBookmarkResult> => requestBookmark(url, tags),
        onSuccess: (result) => {
            if (!("bookmark" in result)) {
                return;
            }

            const { bookmark } = result;

            queryClient
                .getQueriesData<BookmarkListData>({ queryKey: queryKeys.bookmarkLists })
                .forEach(([key, current]) => {
                    if (!current) {
                        return;
                    }

                    const filter = parseBookmarkListFilter(key);
                    const belongs =
                        filter?.scope === "active" &&
                        !filter.query &&
                        (!filter.tag || bookmark.tags.some((name) => tagNameKey(name) === tagNameKey(filter.tag)));

                    if (belongs) {
                        queryClient.setQueryData<BookmarkListData>(key, {
                            ...current,
                            pages: insertBookmarkIntoPages(current.pages, bookmark, filter.sortBy)
                        });
                    }
                });

            void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkLists });
            void queryClient.invalidateQueries({ queryKey: queryKeys.tags });
        }
    });
};

const useUpdateBookmark = (): AsyncMutation<UpdateBookmarkResult, UpdateBookmarkInput> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: requestBookmarkUpdate,
        onSuccess: (result) => {
            if (!("bookmark" in result)) {
                return;
            }

            void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkLists });
            void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkContent(result.bookmark.id) });
            void queryClient.invalidateQueries({ queryKey: queryKeys.tags });
        }
    });
};

export { useAddBookmark, useUpdateBookmark };
