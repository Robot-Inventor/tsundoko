// The share outcome is a set of counters: zero is where they start, one is their step.
// oxlint-disable no-magic-numbers
import { type AddBookmarkResult, requestBookmark } from "../lib/addBookmark";
import { type BookmarkListData, insertBookmarkIntoPages } from "../lib/bookmarkListCache";
import { type UpdateBookmarkInput, type UpdateBookmarkResult, requestBookmarkUpdate } from "../lib/updateBookmark";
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

            // The server response is final, so it can go straight into every cached list the new
            // bookmark belongs to without another request.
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

            // The optimistic insert can predate the page the server places the bookmark on, so the
            // list is reconciled once the write has settled.
            void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkLists });
            void queryClient.invalidateQueries({ queryKey: queryKeys.tags });
        }
    });
};

const useUpdateBookmark = (): AsyncMutation<UpdateBookmarkResult, UpdateBookmarkInput> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (input: UpdateBookmarkInput): Promise<UpdateBookmarkResult> => requestBookmarkUpdate(input),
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

interface ShareOutcome {
    added: number;
    duplicate: number;
    failed: number;
}

interface AddShareUrlsInput {
    onDone: (count: number) => void;
    redirectToLogin: () => void;
    tagNames: string[];
    urls: string[];
}

// A 401 ends the run: the share route starts over after sign-in with the same URLs.
const addShareUrls = async ({
    onDone,
    redirectToLogin,
    tagNames,
    urls
}: AddShareUrlsInput): Promise<ShareOutcome | null> => {
    const outcome: ShareOutcome = {
        added: 0,
        duplicate: 0,
        failed: 0
    };

    for (const [index, href] of urls.entries()) {
        // One request at a time keeps the progress count meaningful and the server load flat.
        // oxlint-disable-next-line no-await-in-loop
        const result = await requestBookmark(new URL(href), tagNames);

        if ("bookmark" in result) {
            outcome.added += 1;
        } else if (result.failure === "auth") {
            redirectToLogin();

            return null;
        } else if (result.failure === "duplicate") {
            outcome.duplicate += 1;
        } else {
            outcome.failed += 1;
        }

        onDone(index + 1);
    }

    return outcome;
};

const useShareBookmarks = (): AsyncMutation<ShareOutcome | null, AddShareUrlsInput> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: addShareUrls,
        onSuccess: (outcome) => {
            if (!outcome?.added) {
                return;
            }

            void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkLists });
            void queryClient.invalidateQueries({ queryKey: queryKeys.tags });
        }
    });
};

export { type AddShareUrlsInput, type ShareOutcome, useAddBookmark, useShareBookmarks, useUpdateBookmark };
