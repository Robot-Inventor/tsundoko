import type { AddBookmarkFailure } from "../lib/bookmarkClient";
import type { Bookmark } from "../lib/bookmark";
import type { RefObject } from "react";
import { i18n } from "../lib/i18n";
import { parseBookmarkUrl } from "../lib/bookmarkUrl";
import { useAddBookmark } from "../hooks/useBookmarkMutations";
import { useLoginRedirect } from "../hooks/useLoginRedirect";

const formErrorKeys = {
    duplicate: "errors.bookmark.duplicate",
    fetch: "errors.bookmark.fetchFailed",
    invalid: "errors.bookmark.invalidUrl",
    rateLimit: "errors.rateLimit",
    save: "errors.bookmark.saveFailed"
} as const satisfies Record<Exclude<AddBookmarkFailure, "auth">, string>;

interface AddBookmarkSubmission {
    close: () => void;
    onAdd: (bookmark: Bookmark) => void;
    setError: (value: string) => void;
    tagNames: string[];
    url: string;
    urlInput: RefObject<HTMLInputElement | null>;
}

const useAddBookmarkSubmission = ({
    close,
    onAdd,
    setError,
    tagNames,
    url,
    urlInput
}: AddBookmarkSubmission): { addBookmark: () => Promise<void>; pending: boolean } => {
    const addBookmarkMutation = useAddBookmark();
    const redirectToLogin = useLoginRedirect();

    const addBookmark = async (): Promise<void> => {
        if (addBookmarkMutation.isPending) {
            return;
        }

        setError("");
        const parsed = parseBookmarkUrl(url);

        if (!parsed) {
            setError(i18n.t("errors.bookmark.invalidUrl"));
            urlInput.current?.focus();

            return;
        }

        const result = await addBookmarkMutation.mutateAsync({ tags: tagNames, url: parsed });

        if ("failure" in result) {
            if (result.failure === "auth") {
                redirectToLogin();
            } else {
                setError(i18n.t(formErrorKeys[result.failure]));
            }

            return;
        }

        close();
        onAdd(result.bookmark);
    };

    return {
        addBookmark,
        pending: addBookmarkMutation.isPending
    };
};

export { useAddBookmarkSubmission };
