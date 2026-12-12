import {
    type AddBookmarkResult,
    type UpdateBookmarkInput,
    type UpdateBookmarkResult,
    requestBookmark,
    requestBookmarkUpdate
} from "../lib/bookmarkClient";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AsyncMutation } from "../lib/mutationTypes";
import { applyOptimisticAction } from "../lib/bookmarkActions";
import { queryKeys } from "../lib/queryKeys";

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

            applyOptimisticAction(queryClient, { bookmark: result.bookmark, kind: "add" });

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
