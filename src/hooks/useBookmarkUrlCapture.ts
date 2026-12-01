import { type RefObject, useEffect, useEffectEvent, useState } from "react";
import { isUrlDrag, urlsFromDrop, urlsFromPaste } from "../lib/linkDrop";

interface BookmarkUrlCaptureOptions {
    dialogRef: RefObject<HTMLElement | null>;
    onUrls: (urls: URL[]) => void;
    suspended: boolean;
}

interface CaptureHandlers {
    blocked: () => boolean;
    onDraggingChange: (dragging: boolean) => void;
    onUrls: (urls: URL[]) => void;
    signal: AbortSignal;
}

const modalSelector =
    '[data-slot="alert-dialog-content"], [data-slot="dialog-content"], [data-slot="drawer-popup"], [data-slot="sheet-content"]';

const noDragDepth = 0;
const dragDepthStep = 1;

const isEditable = (target: EventTarget | null): boolean =>
    target instanceof HTMLElement &&
    (target.isContentEditable || target.closest('input, textarea, select, [contenteditable="true"]') !== null);

const registerDragCapture = ({ blocked, onDraggingChange, onUrls, signal }: CaptureHandlers): void => {
    let dragDepth = noDragDepth;

    const stopDrag = (): void => {
        dragDepth = noDragDepth;
        onDraggingChange(false);
    };

    const onDragEnter = (event: DragEvent): void => {
        dragDepth += dragDepthStep;
        const data = event.dataTransfer;
        const urlDrag = data !== null && isUrlDrag(data.types);
        const ignored = !urlDrag || isEditable(event.target);

        if (ignored || blocked()) return;

        onDraggingChange(true);
    };

    const onDragOver = (event: DragEvent): void => {
        const data = event.dataTransfer;
        const urlDrag = data !== null && isUrlDrag(data.types);

        if (urlDrag && isEditable(event.target)) {
            return;
        }

        event.preventDefault();

        if (data && urlDrag) {
            data.dropEffect = "copy";
        }
    };

    const onDragLeave = (): void => {
        dragDepth -= dragDepthStep;

        if (dragDepth <= noDragDepth) {
            stopDrag();
        }
    };

    const onDrop = (event: DragEvent): void => {
        const data = event.dataTransfer;
        const urlDrag = data !== null && isUrlDrag(data.types);
        const keepForField = urlDrag && isEditable(event.target);

        stopDrag();

        if (!data || keepForField) {
            return;
        }

        event.preventDefault();

        if (blocked()) {
            return;
        }

        const urls = urlsFromDrop({
            text: data.getData("text/plain"),
            uriList: data.getData("text/uri-list")
        });

        if (urls.length) {
            onUrls(urls);
        }
    };

    window.addEventListener("dragenter", onDragEnter, { signal });
    window.addEventListener("dragover", onDragOver, { signal });
    window.addEventListener("dragleave", onDragLeave, { signal });
    window.addEventListener("drop", onDrop, { signal });
    window.addEventListener("dragend", stopDrag, { signal });
};

const registerPasteCapture = ({ blocked, onUrls, signal }: CaptureHandlers): void => {
    const onPaste = (event: ClipboardEvent): void => {
        const fieldHandled = event.defaultPrevented || isEditable(event.target);

        if (fieldHandled || blocked()) return;

        const text = event.clipboardData?.getData("text");

        if (!text) return;

        const urls = urlsFromPaste(text);

        if (!urls.length) return;

        event.preventDefault();
        onUrls(urls);
    };

    document.addEventListener("paste", onPaste, { signal });
};

const useBookmarkUrlCapture = ({ dialogRef, onUrls, suspended }: BookmarkUrlCaptureOptions): boolean => {
    const [dragging, setDragging] = useState(false);
    const blocked = useEffectEvent((): boolean => {
        if (suspended) return true;

        const ownDialog = dialogRef.current;

        return Array.from(document.querySelectorAll(modalSelector)).some((modal) => !ownDialog?.contains(modal));
    });

    const capture = useEffectEvent(onUrls);

    useEffect(() => {
        const controller = new AbortController();
        const handlers = {
            blocked: (): boolean => blocked(),
            onDraggingChange: setDragging,
            onUrls: (urls: URL[]): void => {
                capture(urls);
            },
            signal: controller.signal
        } as const;

        registerDragCapture(handlers);
        registerPasteCapture(handlers);

        return (): void => {
            controller.abort();
        };
    }, []);

    return dragging;
};

export { useBookmarkUrlCapture };
