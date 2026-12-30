import { type Bookmark, maxBookmarkTitleLength } from "../lib/bookmark";
import type { RefObject } from "react";
import type { UpdateBookmarkFailure } from "../lib/bookmarkClient";
import { useBookmarkActions } from "./useBookmarkActions";
import { useSignInRedirect } from "./useSignInRedirect";
import { useTranslation } from "react-i18next";
import { useUpdateBookmark } from "./useBookmarkMutations";

const failureKeys = {
    invalid: "errors.bookmark.invalidTitle",
    notFound: "errors.bookmark.notFound",
    rateLimit: "errors.rateLimit",
    save: "errors.bookmark.saveFailed"
} as const satisfies Record<Exclude<UpdateBookmarkFailure, "auth">, string>;

type TitleFailure = "" | "errors.bookmark.invalidTitle" | "errors.bookmark.tooLong";

const titleFailure = (title: string): TitleFailure => {
    if (title === "") return "errors.bookmark.invalidTitle";
    if (title.length > maxBookmarkTitleLength) return "errors.bookmark.tooLong";

    return "";
};

interface EditBookmarkSaveParams {
    bookmark: Bookmark;
    onOpenChange: (open: boolean) => void;
    setError: (error: string) => void;
    setInvalid: (invalid: boolean) => void;
    tagNames: string[];
    title: string;
    titleInput: RefObject<HTMLInputElement | null>;
}

const useEditBookmarkSave = (options: EditBookmarkSaveParams): (() => Promise<void>) => {
    const { bookmark, onOpenChange, setError, setInvalid, tagNames, title, titleInput } = options;
    const { refreshPendingBookmark } = useBookmarkActions();
    const redirectToSignIn = useSignInRedirect();
    const updateBookmark = useUpdateBookmark();
    const { t: translate } = useTranslation();

    return async (): Promise<void> => {
        if (updateBookmark.isPending) return;

        const nextTitle = title.trim();
        const failureKey = titleFailure(nextTitle);

        if (failureKey) {
            setInvalid(true);
            setError(translate(failureKey));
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
                redirectToSignIn();
            } else {
                setError(translate(failureKeys[result.failure]));
            }

            return;
        }

        onOpenChange(false);
        refreshPendingBookmark(result.bookmark);
    };
};

export { useEditBookmarkSave };
