import { type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, useEffect, useRef } from "react";
import { openOverlaySelector, touchPointerType } from "../lib/swipe";
import { parseReaderSwipeAction, parseSwipeAction } from "../lib/swipeActions";
import type { Account } from "../lib/tagClient";
import { desktopLayout } from "./useSearch";
import { errorMessage } from "../lib/i18n";
import { notifyError } from "../lib/client";
import { queryKeys } from "../lib/query";
import { usePatchAccount } from "./useAccount";
import { useQueryClient } from "@tanstack/react-query";

const longPressDurationMs = 500;
const moveTolerancePx = 10;
const swipeActivationPx = 32;
const pinchZoomThreshold = 1.001;
const gestureOwnerSelector =
    'a, button, label, summary, input, textarea, select, [contenteditable], [role="button"], [role="checkbox"], [role="link"], [role="menuitem"], [role="option"], [role="switch"], [role="tab"], [data-swipe-zone], [data-slot="toast"]';

interface LongPressHandlers {
    onClickCapture: (event: ReactMouseEvent<HTMLElement>) => void;
    onContextMenu: (event: ReactMouseEvent<HTMLElement>) => void;
    onPointerCancel: () => void;
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerUp: () => void;
}

const useLongPress = (onLongPress: () => void): LongPressHandlers => {
    const timer = useRef<number | null>(null);
    const origin = useRef<{ x: number; y: number } | null>(null);
    const suppressClick = useRef(false);

    const clear = (): void => {
        if (timer.current !== null) {
            clearTimeout(timer.current);
        }

        timer.current = null;
        origin.current = null;
    };

    useEffect(() => clear, []);

    const handleClickCapture = (event: ReactMouseEvent<HTMLElement>): void => {
        if (!suppressClick.current) return;

        event.preventDefault();
        event.stopPropagation();
        suppressClick.current = false;
    };

    const handleContextMenu = (event: ReactMouseEvent<HTMLElement>): void => {
        if (window.matchMedia("(hover: none)").matches) {
            event.preventDefault();
        }
    };

    const handlePointerDown = (event: ReactPointerEvent<HTMLElement>): void => {
        if (event.pointerType !== "touch" || !event.isPrimary) return;

        suppressClick.current = false;

        event.currentTarget.setPointerCapture(event.pointerId);

        origin.current = {
            x: event.clientX,
            y: event.clientY
        };

        timer.current = window.setTimeout(() => {
            timer.current = null;
            suppressClick.current = true;
            onLongPress();
        }, longPressDurationMs);
    };

    const handlePointerMove = (event: ReactPointerEvent<HTMLElement>): void => {
        const start = origin.current;

        if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > moveTolerancePx) {
            clear();
        }
    };

    return {
        onClickCapture: handleClickCapture,
        onContextMenu: handleContextMenu,
        onPointerCancel: clear,
        onPointerDown: handlePointerDown,
        onPointerMove: handlePointerMove,
        onPointerUp: clear
    };
};

type SwipeActionField = "swipeActionLeft" | "swipeActionReaderUp" | "swipeActionRight";

const useSwipeActionChange = (account: Account | null): ((field: SwipeActionField, value: string | null) => void) => {
    const queryClient = useQueryClient();
    const patchAccount = usePatchAccount();

    return (field, value): void => {
        if (!account || patchAccount.isPending) return;

        const previous = queryClient.getQueryData<Account>(queryKeys.account);
        const next =
            field === "swipeActionReaderUp"
                ? parseReaderSwipeAction(value, account[field])
                : parseSwipeAction(value, account[field]);

        if (next === account[field]) return;

        queryClient.setQueryData<Account>(queryKeys.account, (current) =>
            current
                ? {
                      ...current,
                      [field]: next
                  }
                : current
        );

        void patchAccount.mutateAsync({ [field]: next }).catch(() => {
            queryClient.setQueryData(queryKeys.account, previous);
            notifyError(errorMessage("auth.swipeActionSaveFailed"));
        });
    };
};

const useSwipeToOpenMenu = ({ enabled, onOpen }: { enabled: boolean; onOpen: () => void }): void => {
    useEffect(() => {
        const viewport = window.visualViewport;

        if (viewport === null) return;

        const syncZoom = (): void => {
            document.documentElement.dataset["zoomed"] = String(viewport.scale > pinchZoomThreshold);
        };

        syncZoom();
        viewport.addEventListener("resize", syncZoom);

        return (): void => {
            viewport.removeEventListener("resize", syncZoom);
            delete document.documentElement.dataset["zoomed"];
        };
    }, []);

    useEffect(() => {
        if (!enabled) return;

        let gesture: [number, number, number] | null = null;
        const endGesture = (): void => {
            gesture = null;
        };

        const handlePointerDown = (event: PointerEvent): void => {
            const { target } = event;

            if (!event.isPrimary) {
                endGesture();

                return;
            }

            if (event.pointerType !== touchPointerType || window.matchMedia(desktopLayout).matches) return;

            if (!(target instanceof Element)) return;

            if (target.closest(gestureOwnerSelector) !== null || document.querySelector(openOverlaySelector) !== null) {
                return;
            }

            gesture = [event.pointerId, event.clientX, event.clientY];
        };

        const handlePointerMove = (event: PointerEvent): void => {
            if (gesture === null) return;

            const [pointerId, startX, startY] = gesture;
            if (event.pointerId !== pointerId) return;

            const deltaX = event.clientX - startX;
            const deltaY = event.clientY - startY;

            if (Math.abs(deltaY) > swipeActivationPx && Math.abs(deltaY) > Math.abs(deltaX)) {
                endGesture();

                return;
            }

            if (deltaX >= swipeActivationPx && deltaX > Math.abs(deltaY)) {
                endGesture();
                onOpen();
            }
        };

        const controller = new AbortController();

        document.addEventListener("pointerdown", handlePointerDown, { signal: controller.signal });
        document.addEventListener("pointermove", handlePointerMove, { signal: controller.signal });
        document.addEventListener("pointerup", endGesture, { signal: controller.signal });
        document.addEventListener("pointercancel", endGesture, { signal: controller.signal });

        return (): void => {
            controller.abort();
        };
    }, [enabled, onOpen]);
};

export { useLongPress, useSwipeActionChange, useSwipeToOpenMenu };
