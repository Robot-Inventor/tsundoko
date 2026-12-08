import { DialogContent, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import type { ReactNode, RefObject } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/Input";
import { TagInput } from "./TagInput";
import { maxBookmarkUrlLength } from "../lib/bookmarkUrl";
import { useTranslation } from "react-i18next";

const errorId = "add-bookmark-error";

interface AddBookmarkFormProps {
    addBookmark: () => Promise<void>;
    close: () => void;
    contentRef: RefObject<HTMLDivElement | null>;
    error: string;
    pending: boolean;
    setError: (value: string) => void;
    setTagNames: (value: string[]) => void;
    setUrl: (value: string) => void;
    tagNames: string[];
    url: string;
    urlInput: RefObject<HTMLInputElement | null>;
}

const AddBookmarkForm = ({
    addBookmark,
    close,
    contentRef,
    error,
    pending,
    setError,
    setTagNames,
    setUrl,
    tagNames,
    url,
    urlInput
}: AddBookmarkFormProps): ReactNode => {
    const { t: translate } = useTranslation();

    return (
        <DialogContent initialFocus={urlInput} ref={contentRef}>
            <DialogHeader>
                <DialogTitle>{translate("bookmark.addTitle")}</DialogTitle>
            </DialogHeader>
            <form
                className="space-y-4"
                noValidate
                onSubmit={(event) => {
                    event.preventDefault();
                    void addBookmark();
                }}
            >
                <Input
                    aria-describedby={error ? errorId : ""}
                    aria-invalid={Boolean(error)}
                    aria-label={translate("bookmark.urlLabel")}
                    autoCapitalize="none"
                    autoComplete="url"
                    autoCorrect="off"
                    maxLength={maxBookmarkUrlLength}
                    name="url"
                    onChange={(event) => {
                        setUrl(event.currentTarget.value);
                        setError("");
                    }}
                    placeholder={translate("bookmark.urlPlaceholder")}
                    readOnly={pending}
                    ref={urlInput}
                    required
                    spellCheck={false}
                    type="url"
                    value={url}
                />
                <TagInput disabled={pending} onChange={setTagNames} value={tagNames} />
                {error ? (
                    <p className="text-sm wrap-anywhere text-destructive" id={errorId} role="alert">
                        {error}
                    </p>
                ) : null}
                <p aria-live="polite" className="sr-only">
                    {pending ? translate("bookmark.fetchingStatus") : ""}
                </p>
                <DialogFooter>
                    <Button onClick={close} type="button" variant="outline">
                        {translate("common.cancel")}
                    </Button>
                    <Button disabled={pending} type="submit">
                        {pending ? translate("bookmark.fetchingButton") : translate("common.add")}
                    </Button>
                </DialogFooter>
            </form>
        </DialogContent>
    );
};

export { AddBookmarkForm };
