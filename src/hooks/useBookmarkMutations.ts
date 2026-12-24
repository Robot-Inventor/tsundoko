import {
    type AddBookmarkResult,
    type UpdateBookmarkInput,
    type UpdateBookmarkResult,
    applyOptimisticAction,
    requestBookmark,
    requestBookmarkUpdate
} from "../lib/bookmarkClient";
import { type AsyncMutation, queryKeys } from "../lib/client";
import { type RefObject, useEffect, useEffectEvent, useState } from "react";
import { isUrlDrag, urlsFromDrop, urlsFromPaste } from "../lib/share";
import { useMutation, useQueryClient } from "@tanstack/react-query";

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

interface AddBookmarkInput {
    tags: string[];
    url: URL;
}

const useAddBookmark = (): AsyncMutation<AddBookmarkResult, AddBookmarkInput> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ tags, url }: AddBookmarkInput): Promise<AddBookmarkResult> => requestBookmark(url, tags),
        onSuccess: (result) => {
            if (!("bookmark" in result)) {
                return;
            }

            applyOptimisticAction(queryClient, { bookmark: result.bookmark, kind: "add" });

            void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkLists });
            void queryClient.invalidateQueries({ queryKey: queryKeys.tags });
        }
    });
};

const useUpdateBookmark = (): AsyncMutation<UpdateBookmarkResult, UpdateBookmarkInput> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: requestBookmarkUpdate,
        onSuccess: (result) => {
            if (!("bookmark" in result)) {
                return;
            }

            void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkLists });
            void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkContent(result.bookmark.id) });
            void queryClient.invalidateQueries({ queryKey: queryKeys.tags });
        }
    });
};

export { type ShareOutcome, useAddBookmark, useBookmarkUrlCapture, useShareBookmarks, useUpdateBookmark };
