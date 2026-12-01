// oxlint-disable import/max-dependencies -- The dialog wires form state, validation, and locale.
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "./ui/dialog";
import { type ReactNode, useRef, useState } from "react";
import { maxBookmarkUrlLength, parseBookmarkUrl } from "../lib/bookmarkUrl";
import type { AddBookmarkFailure } from "../lib/bookmarkClient";
import type { Bookmark } from "../lib/bookmark";
import { Button } from "./ui/button";
import { Input } from "./ui/Input";
import { PlusIcon } from "lucide-react";
import { TagInput } from "./TagInput";
import { cn } from "../lib/utils";
import { i18n } from "../lib/i18n";
import { useAddBookmark } from "../hooks/useBookmarkMutations";
import { useBookmarkUrlCapture } from "../hooks/useBookmarkUrlCapture";
import { useLoginRedirect } from "../hooks/useLoginRedirect";
import { useNavigate } from "@tanstack/react-router";
import { useSearchContext } from "../hooks/useSearch";
import { useTranslation } from "react-i18next";

const formErrorKeys = {
    duplicate: "errors.bookmark.duplicate",
    fetch: "errors.bookmark.fetchFailed",
    invalid: "errors.bookmark.invalidUrl",
    rateLimit: "errors.rateLimit",
    save: "errors.bookmark.saveFailed"
} as const satisfies Record<Exclude<AddBookmarkFailure, "auth">, string>;

const errorId = "add-bookmark-error";

interface AddBookmarkDialogProps {
    initialTag?: string | undefined;
    onAdd: (bookmark: Bookmark) => void;
}

// oxlint-disable-next-line max-lines-per-function, max-statements -- The dialog composes its triggers, form, and drop overlay; splitting would only pass the same state through props.
const AddBookmarkDialog = ({ initialTag, onAdd }: AddBookmarkDialogProps): ReactNode => {
    const initialTags = initialTag ? [initialTag] : [];
    const search = useSearchContext();
    const [open, setOpen] = useState(false);
    const [wasOpen, setWasOpen] = useState(open);
    const [url, setUrl] = useState("");
    const [tagNames, setTagNames] = useState<string[]>(initialTags);
    const [error, setError] = useState("");
    const urlInput = useRef<HTMLInputElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    const addBookmarkMutation = useAddBookmark();
    const redirectToLogin = useLoginRedirect();
    const navigate = useNavigate();
    const inactive = open || search.searchOpen;
    const { t: translate } = useTranslation();

    if (open !== wasOpen) {
        setWasOpen(open);

        if (open) {
            setTagNames(initialTags);
        }
    }

    const captureUrls = (urls: URL[]): void => {
        const [single, ...rest] = urls;

        if (single && !rest.length) {
            setUrl(single.href);
            setError("");
            setOpen(true);

            return;
        }

        const text = urls.map((nextUrl) => nextUrl.href).join("\n");
        void navigate({
            search: {
                tags: initialTag,
                text
            },
            state: (previous) => ({
                ...previous,
                internalShare: true
            }),
            to: "/share"
        });
    };

    const dragging = useBookmarkUrlCapture({
        dialogRef: contentRef,
        onUrls: captureUrls,
        suspended: search.searchOpen
    });

    const close = (): void => {
        setOpen(false);
        setUrl("");
        setError("");
    };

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

    return (
        <>
            <Dialog
                onOpenChange={(nextOpen) => {
                    if (nextOpen) {
                        setOpen(true);

                        return;
                    }

                    close();
                }}
                open={open}
            >
                <DialogTrigger render=<Button className="hidden md:inline-flex" />>
                    <PlusIcon aria-hidden="true" />
                    {translate("common.add")}
                </DialogTrigger>
                <DialogTrigger
                    aria-label={translate("bookmark.addTitle")}
                    inert={inactive}
                    render=<Button
                        className={cn(
                            "fixed right-6 bottom-[calc(1.5rem_+_env(safe-area-inset-bottom))] z-40 size-14 rounded-full shadow-lg transition-[opacity,scale] duration-200 md:hidden",
                            inactive && "scale-50 opacity-0"
                        )}
                        size="icon"
                    />
                >
                    <PlusIcon aria-hidden="true" className="size-6" />
                </DialogTrigger>
                {/* Base UI focuses the popup itself on touch to avoid opening the on-screen keyboard.
                    The URL field is the only input, so focus it instead. On iOS this still will not
                    raise the keyboard because the focus happens outside the tap's gesture. */}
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
                            readOnly={addBookmarkMutation.isPending}
                            ref={urlInput}
                            required
                            spellCheck={false}
                            type="url"
                            value={url}
                        />
                        <TagInput disabled={addBookmarkMutation.isPending} onChange={setTagNames} value={tagNames} />
                        {error ? (
                            <p className="text-sm wrap-anywhere text-destructive" id={errorId} role="alert">
                                {error}
                            </p>
                        ) : null}
                        <p aria-live="polite" className="sr-only">
                            {addBookmarkMutation.isPending ? translate("bookmark.fetchingStatus") : ""}
                        </p>
                        <DialogFooter className="flex-row justify-end">
                            <Button onClick={close} type="button" variant="outline">
                                {translate("common.cancel")}
                            </Button>
                            <Button disabled={addBookmarkMutation.isPending} type="submit">
                                {addBookmarkMutation.isPending
                                    ? translate("bookmark.fetchingButton")
                                    : translate("common.add")}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
            {dragging ? (
                <div className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center bg-background/80">
                    <p className="rounded-xl border-2 border-dashed border-primary px-6 py-4 text-sm font-medium">
                        {translate("bookmark.dropHint")}
                    </p>
                </div>
            ) : null}
        </>
    );
};

export { AddBookmarkDialog };
