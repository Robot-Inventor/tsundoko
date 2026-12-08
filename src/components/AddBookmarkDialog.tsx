import { type ReactNode, useRef, useState } from "react";
import { AddBookmarkForm } from "./AddBookmarkForm";
import { AddBookmarkTriggers } from "./AddBookmarkTriggers";
import type { Bookmark } from "../lib/bookmark";
import { Dialog } from "./ui/dialog";
import { useAddBookmarkSubmission } from "./useAddBookmarkSubmission";
import { useBookmarkUrlCapture } from "../hooks/useBookmarkUrlCapture";
import { useNavigate } from "@tanstack/react-router";
import { useSearchContext } from "../hooks/useSearch";
import { useTranslation } from "react-i18next";

interface AddBookmarkDialogProps {
    initialTag?: string | undefined;
    onAdd: (bookmark: Bookmark) => void;
}

const BookmarkDropHint = (): ReactNode => {
    const { t: translate } = useTranslation();

    return (
        <div className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center bg-background/80">
            <p className="rounded-xl border-2 border-dashed border-primary px-6 py-4 text-sm font-medium">
                {translate("bookmark.dropHint")}
            </p>
        </div>
    );
};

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
    const navigate = useNavigate();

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

    const { addBookmark, pending } = useAddBookmarkSubmission({ close, onAdd, setError, tagNames, url, urlInput });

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
                <AddBookmarkTriggers inactive={open || search.searchOpen} />
                {/* Base UI focuses the popup itself on touch to avoid opening the on-screen keyboard.
                    The URL field is the only input, so focus it instead. On iOS this still will not
                    raise the keyboard because the focus happens outside the tap's gesture. */}
                <AddBookmarkForm
                    addBookmark={addBookmark}
                    close={close}
                    contentRef={contentRef}
                    error={error}
                    pending={pending}
                    setError={setError}
                    setTagNames={setTagNames}
                    setUrl={setUrl}
                    tagNames={tagNames}
                    url={url}
                    urlInput={urlInput}
                />
            </Dialog>
            {dragging ? <BookmarkDropHint /> : null}
        </>
    );
};

export { AddBookmarkDialog };
