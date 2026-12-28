import * as bookmark from "../lib/bookmarkClient";
import { type AsyncMutation, queryKeys } from "../lib/client";
import { type RefObject, useEffect, useEffectEvent, useState } from "react";
import { isUrlDrag, urlsFromDrop, urlsFromPaste } from "../lib/share";
import { useMutation, useQueryClient } from "@tanstack/react-query";

const noDragDepth = 0;
const modalSelector =
    '[data-slot="alert-dialog-content"], [data-slot="dialog-content"], [data-slot="drawer-popup"], [data-slot="sheet-content"]';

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

interface ShareOutcome {
    added: number;
    duplicate: number;
    failed: number;
}

interface AddShareUrlsInput {
    onDone: (count: number) => void;
    redirectToSignIn: () => void;
    tagNames: string[];
    urls: string[];
}

const isEditable = (target: EventTarget | null): boolean =>
    target instanceof HTMLElement &&
    (target.isContentEditable || target.closest('input, textarea, select, [contenteditable="true"]') !== null);

const registerCapture = ({ blocked, onDraggingChange, onUrls, signal }: CaptureHandlers): void => {
    let dragDepth = noDragDepth;

    const stopDrag = (): void => {
        dragDepth = noDragDepth;
        onDraggingChange(false);
    };

    const onDragEnter = (event: DragEvent): void => {
        dragDepth++;
        const data = event.dataTransfer;
        const urlDrag = data !== null && isUrlDrag(data.types);
        const ignored = !urlDrag || isEditable(event.target) || blocked();
        if (ignored) return;

        onDraggingChange(true);
    };

    const onDragOver = (event: DragEvent): void => {
        const data = event.dataTransfer;
        const urlDrag = data !== null && isUrlDrag(data.types);

        if (urlDrag && isEditable(event.target)) return;

        event.preventDefault();

        if (data && urlDrag) {
            data.dropEffect = "copy";
        }
    };

    const onDragLeave = (): void => {
        dragDepth--;
        if (dragDepth <= noDragDepth) {
            stopDrag();
        }
    };

    const onDrop = (event: DragEvent): void => {
        const data = event.dataTransfer;
        const urlDrag = data !== null && isUrlDrag(data.types);
        const keepForField = urlDrag && isEditable(event.target);

        stopDrag();

        if (!data || keepForField) return;

        event.preventDefault();
        if (blocked()) return;

        const urls = urlsFromDrop({ text: data.getData("text/plain"), uriList: data.getData("text/uri-list") });
        if (urls.length) {
            onUrls(urls);
        }
    };

    const onPaste = (event: ClipboardEvent): void => {
        const ignored = event.defaultPrevented || isEditable(event.target) || blocked();

        if (ignored) return;

        const urls = urlsFromPaste(event.clipboardData?.getData("text") ?? "");

        if (!urls.length) return;

        event.preventDefault();
        onUrls(urls);
    };

    window.addEventListener("dragenter", onDragEnter, { signal });
    window.addEventListener("dragover", onDragOver, { signal });
    window.addEventListener("dragleave", onDragLeave, { signal });
    window.addEventListener("drop", onDrop, { signal });
    window.addEventListener("dragend", stopDrag, { signal });
    document.addEventListener("paste", onPaste, { signal });
};

const useBookmarkUrlCapture = ({ dialogRef, onUrls, suspended }: BookmarkUrlCaptureOptions): boolean => {
    const [dragging, setDragging] = useState(false);
    const blocked = useEffectEvent(
        (): boolean =>
            suspended ||
            Array.from(document.querySelectorAll(modalSelector)).some((modal) => !dialogRef.current?.contains(modal))
    );

    const capture = useEffectEvent(onUrls);

    useEffect(() => {
        const controller = new AbortController();
        registerCapture({
            blocked: (): boolean => blocked(),
            onDraggingChange: setDragging,
            onUrls: (urls: URL[]): void => {
                capture(urls);
            },
            signal: controller.signal
        });

        return (): void => {
            controller.abort();
        };
    }, []);

    return dragging;
};

const addShareUrls = async (input: AddShareUrlsInput): Promise<ShareOutcome | null> => {
    const { onDone, redirectToSignIn, tagNames, urls } = input;
    const outcome: ShareOutcome = {
        added: 0,
        duplicate: 0,
        failed: 0
    };

    for (const href of urls) {
        // oxlint-disable-next-line no-await-in-loop -- Sequential requests bound server load and report progress in order.
        const result = await bookmark.requestBookmark(new URL(href), tagNames);

        if ("bookmark" in result) {
            outcome.added++;
        } else if (result.failure === "auth") {
            redirectToSignIn();

            return null;
        } else {
            outcome[result.failure === "duplicate" ? "duplicate" : "failed"]++;
        }

        onDone(outcome.added + outcome.duplicate + outcome.failed);
    }

    return outcome;
};

const useShareBookmarks = (): AsyncMutation<ShareOutcome | null, AddShareUrlsInput> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: addShareUrls,
        onSuccess: (outcome) => {
            if (!outcome?.added) return;

            void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkLists });
            void queryClient.invalidateQueries({ queryKey: queryKeys.tags });
        }
    });
};

const useAddBookmark = (): AsyncMutation<bookmark.AddBookmarkResult, { tags: string[]; url: URL }> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ tags, url }: { tags: string[]; url: URL }): Promise<bookmark.AddBookmarkResult> =>
            bookmark.requestBookmark(url, tags),
        onSuccess: (result) => {
            if (!("bookmark" in result)) return;

            bookmark.applyOptimisticAction(queryClient, { bookmark: result.bookmark, kind: "add" });
            void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkLists });
            void queryClient.invalidateQueries({ queryKey: queryKeys.tags });
        }
    });
};

const useUpdateBookmark = (): AsyncMutation<bookmark.UpdateBookmarkResult, bookmark.UpdateBookmarkInput> => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: bookmark.requestBookmarkUpdate,
        onSuccess: (result) => {
            if (!("bookmark" in result)) return;

            void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkLists });
            void queryClient.invalidateQueries({ queryKey: queryKeys.bookmarkContent(result.bookmark.id) });
            void queryClient.invalidateQueries({ queryKey: queryKeys.tags });
        }
    });
};

export { type ShareOutcome, useBookmarkUrlCapture, useShareBookmarks, useAddBookmark, useUpdateBookmark };
