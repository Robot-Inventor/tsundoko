import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AsyncMutation } from "../lib/mutationTypes";
import { queryKeys } from "../lib/queryKeys";
import { requestBookmark } from "../lib/bookmarkClient";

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

const addShareUrls = async ({
    onDone,
    redirectToLogin,
    tagNames,
    urls
}: AddShareUrlsInput): Promise<ShareOutcome | null> => {
    const outcome = {
        added: 0,
        duplicate: 0,
        failed: 0
    };

    let done = 0;

    for (const href of urls) {
        // oxlint-disable-next-line no-await-in-loop -- Sequential requests bound server load and report progress in order.
        const result = await requestBookmark(new URL(href), tagNames);

        if ("bookmark" in result) {
            outcome.added++;
        } else if (result.failure === "auth") {
            redirectToLogin();

            return null;
        } else {
            outcome[result.failure === "duplicate" ? "duplicate" : "failed"]++;
        }

        done++;
        onDone(done);
    }

    return outcome;
};

const useShareBookmarks = (): AsyncMutation<ShareOutcome | null, AddShareUrlsInput> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: addShareUrls,
        onSuccess: (outcome) => {
            if (outcome?.added) {
                void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkLists });
                void queryClient.invalidateQueries({ queryKey: queryKeys.tags });
            }
        }
    });
};

export { type ShareOutcome, useShareBookmarks };
