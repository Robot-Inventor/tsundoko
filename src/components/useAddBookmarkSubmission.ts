import { type Bookmark, parseBookmarkUrl } from "../lib/bookmark";
import type { AddBookmarkFailure } from "../lib/bookmarkClient";
import type { RefObject } from "react";
import { useAddBookmark } from "../hooks/useBookmarkMutations";
import { useSignInRedirect } from "../hooks/useSignInRedirect";
import { useTranslation } from "react-i18next";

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
    const redirectToSignIn = useSignInRedirect();
    const { t: translate } = useTranslation();

    const addBookmark = async (): Promise<void> => {
        if (addBookmarkMutation.isPending) return;

        setError("");
        const parsed = parseBookmarkUrl(url);

        if (!parsed) {
            setError(translate("errors.bookmark.invalidUrl"));
            urlInput.current?.focus();

            return;
        }

        const result = await addBookmarkMutation.mutateAsync({ tags: tagNames, url: parsed });

        if ("failure" in result) {
            if (result.failure === "auth") {
                redirectToSignIn();
            } else {
                setError(translate(formErrorKeys[result.failure]));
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
