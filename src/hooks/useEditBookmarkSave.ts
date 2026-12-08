import type { Bookmark } from "../lib/bookmark";
import type { RefObject } from "react";
import type { UpdateBookmarkFailure } from "../lib/bookmarkClient";
import { i18n } from "../lib/i18n";
import { useBookmarkActions } from "./useBookmarkActions";
import { useLoginRedirect } from "./useLoginRedirect";
import { useUpdateBookmark } from "./useBookmarkMutations";

const failureKeys = {
    invalid: "errors.bookmark.invalidTitle",
    notFound: "errors.bookmark.notFound",
    rateLimit: "errors.rateLimit",
    save: "errors.bookmark.saveFailed"
} as const satisfies Record<Exclude<UpdateBookmarkFailure, "auth">, string>;

interface EditBookmarkSaveParams {
    bookmark: Bookmark;
    onOpenChange: (open: boolean) => void;
    setError: (error: string) => void;
    setInvalid: (invalid: boolean) => void;
    tagNames: string[];
    title: string;
    titleInput: RefObject<HTMLInputElement | null>;
}

const useEditBookmarkSave = ({
    bookmark,
    onOpenChange,
    setError,
    setInvalid,
    tagNames,
    title,
    titleInput
}: EditBookmarkSaveParams): (() => Promise<void>) => {
    const { refreshPendingBookmark } = useBookmarkActions();
    const redirectToLogin = useLoginRedirect();
    const updateBookmark = useUpdateBookmark();

    return async (): Promise<void> => {
        if (updateBookmark.isPending) {
            return;
        }

        const nextTitle = title.trim();

        if (!nextTitle) {
            setInvalid(true);
            setError(i18n.t("errors.bookmark.invalidTitle"));
            titleInput.current?.focus();

            return;
        }

        setInvalid(false);
        setError("");
        const result = await updateBookmark.mutateAsync({
            id: bookmark.id,
            tags: tagNames,
            title: nextTitle
        });

        if ("failure" in result) {
            if (result.failure === "auth") {
                redirectToLogin();
            } else {
                setError(i18n.t(failureKeys[result.failure]));
            }

            return;
        }

        onOpenChange(false);
        refreshPendingBookmark(result.bookmark);
    };
};

export { useEditBookmarkSave };
