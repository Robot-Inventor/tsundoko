import { type RefObject, useEffect, useRef, useState } from "react";
import { isUrlDrag, urlsFromDrop, urlsFromPaste } from "../lib/linkDrop";

interface BookmarkUrlCaptureOptions {
    dialogRef: RefObject<HTMLElement | null>;
    onUrls: (urls: URL[]) => void;
    // The search overlay owns the keyboard while it is open.
    suspended: boolean;
}

interface CaptureHandlers {
    blocked: () => boolean;
    onUrls: (urls: URL[]) => void;
}

// Toasts also use role="dialog", so the query names the modal surfaces the app renders.
// A toast must not hold the drop and paste handlers back for its five seconds on screen.
const modalSelector = [
    '[data-slot="alert-dialog-content"]',
    '[data-slot="dialog-content"]',
    '[data-slot="drawer-popup"]',
    '[data-slot="sheet-content"]'
].join(", ");

const noDragDepth = 0;
const dragDepthStep = 1;

const isEditable = (target: EventTarget | null): boolean =>
    target instanceof HTMLElement &&
    (target.isContentEditable || target.closest('input, textarea, select, [contenteditable="true"]') !== null);

const registerDragCapture = ({
    blocked,
    onDraggingChange,
    onUrls
}: CaptureHandlers & { onDraggingChange: (dragging: boolean) => void }): (() => void) => {
    let dragDepth = noDragDepth;

    const stopDrag = (): void => {
        dragDepth = noDragDepth;
        onDraggingChange(false);
    };

    const onDragEnter = (event: DragEvent): void => {
        // Every enter is counted so the matching leave can decrement; only the overlay itself
        // is gated, otherwise one skipped enter unbalances the counter for the rest of the drag.
        dragDepth += dragDepthStep;

        const urlDrag = event.dataTransfer;
        const noUrl = !urlDrag || !isUrlDrag(urlDrag.types);
        const ignored = noUrl || isEditable(event.target);

        if (ignored || blocked()) {
            return;
        }

        onDraggingChange(true);
    };

    const onDragOver = (event: DragEvent): void => {
        const urlDrag = event.dataTransfer;
        const textDrag = urlDrag !== null && isUrlDrag(urlDrag.types);

        // A text drag over a field belongs to the field, but a file drag there must not navigate.
        if (textDrag && isEditable(event.target)) {
            return;
        }

        // Claim every other drop so the browser never opens whatever was dragged.
        event.preventDefault();

        if (!urlDrag || !textDrag) {
            return;
        }

        urlDrag.dropEffect = "copy";
    };

    const onDragLeave = (): void => {
        dragDepth -= dragDepthStep;

        if (dragDepth <= noDragDepth) {
            stopDrag();
        }
    };

    const onDrop = (event: DragEvent): void => {
        const urlDrag = event.dataTransfer;
        const textDrag = urlDrag !== null && isUrlDrag(urlDrag.types);
        const keepForField = textDrag && isEditable(event.target);

        stopDrag();

        if (!urlDrag || keepForField) {
            return;
        }

        // Claim the drop even when it is ignored, so the page does not navigate away.
        event.preventDefault();

        if (blocked()) {
            return;
        }

        const urls = urlsFromDrop({
            text: urlDrag.getData("text/plain"),
            uriList: urlDrag.getData("text/uri-list")
        });

        if (urls.length) {
            onUrls(urls);
        }
    };

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    // A cancelled drag can end without the matching dragleave, leaving the overlay up.
    window.addEventListener("dragend", stopDrag);

    return (): void => {
        window.removeEventListener("dragenter", onDragEnter);
        window.removeEventListener("dragover", onDragOver);
        window.removeEventListener("dragleave", onDragLeave);
        window.removeEventListener("drop", onDrop);
        window.removeEventListener("dragend", stopDrag);
    };
};

const registerPasteCapture = ({ blocked, onUrls }: CaptureHandlers): (() => void) => {
    const onPaste = (event: ClipboardEvent): void => {
        const fieldHandled = event.defaultPrevented || isEditable(event.target);

        if (fieldHandled || blocked()) {
            return;
        }

        const text = event.clipboardData?.getData("text");

        if (!text) {
            return;
        }

        const urls = urlsFromPaste(text);

        if (!urls.length) {
            return;
        }

        event.preventDefault();
        onUrls(urls);
    };

    document.addEventListener("paste", onPaste);

    return (): void => {
        document.removeEventListener("paste", onPaste);
    };
};

// A dropped or pasted link opens the add dialog on a bookmark list page. The handlers live on
// window, so the page behind a modal must stay untouched: a dialog other than the add dialog,
// or a focused text field, keeps its own drop and paste behaviour.
const useBookmarkUrlCapture = ({ dialogRef, onUrls, suspended }: BookmarkUrlCaptureOptions): boolean => {
    const [dragging, setDragging] = useState(false);
    const options = useRef({
        dialogRef,
        onUrls,
        suspended
    });

    useEffect(() => {
        options.current = {
            dialogRef,
            onUrls,
            suspended
        };
    });

    useEffect(() => {
        const blocked = (): boolean => {
            if (options.current.suspended) {
                return true;
            }

            const ownDialog = options.current.dialogRef.current;

            return Array.from(document.querySelectorAll(modalSelector)).some(
                (modal) => ownDialog?.contains(modal) !== true
            );
        };

        const handlers = {
            blocked,
            onUrls: (urls: URL[]): void => {
                options.current.onUrls(urls);
            }
        } as const;

        const removeDrag = registerDragCapture({ ...handlers, onDraggingChange: setDragging });
        const removePaste = registerPasteCapture(handlers);

        return (): void => {
            removeDrag();
            removePaste();
        };
    }, []);

    return dragging;
};

export { useBookmarkUrlCapture };
